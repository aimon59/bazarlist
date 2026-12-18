import { DurableObject } from 'cloudflare:workers';
import { clean, mergeDoc, LIMITS } from './merge.js';

const CODE = /^[A-HJ-NP-Z2-9]{6}$/;
const MAX_SOCKETS = 20;
const KEEP_MS = 30 * 24 * 3600 * 1000; // a room with no activity for 30 days is deleted
const CORS = { 'access-control-allow-origin': '*' };

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/' || url.pathname === '/health') {
      return new Response(JSON.stringify({ ok: true, service: 'kachabazar-sync' }), { headers: { 'content-type': 'application/json', ...CORS } });
    }
    const m = url.pathname.match(/^\/ws\/([A-Za-z0-9]{6})$/);
    if (!m) return new Response('Not found', { status: 404, headers: CORS });
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426, headers: CORS });
    if (env.ALLOWED_ORIGINS) {
      const allowed = String(env.ALLOWED_ORIGINS).split(',').map((s) => s.trim()).filter(Boolean);
      if (!allowed.includes(request.headers.get('Origin') || '')) return new Response('Forbidden', { status: 403 });
    }
    const code = m[1].toUpperCase();
    if (!CODE.test(code)) return new Response('Bad code', { status: 400, headers: CORS });
    const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
    return stub.fetch(request);
  },
};

export class ListRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    // Answered by the runtime without waking the object, so keep-alive pings are free.
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"t":"ping"}', '{"t":"pong"}'));
  }

  async fetch() {
    if (this.ctx.getWebSockets().length >= MAX_SOCKETS) return new Response('Room is full', { status: 503 });
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    const doc = (await this.ctx.storage.get('doc')) || null;
    server.send(JSON.stringify({ t: 'doc', doc }));
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, message) {
    if (typeof message !== 'string' || message.length > LIMITS.bytes) { try { ws.close(1009, 'Message too big'); } catch {} return; }
    let msg;
    try { msg = JSON.parse(message); } catch { return; }
    if (!msg || msg.t !== 'set' || !msg.doc || typeof msg.doc !== 'object') return;
    const incoming = clean(msg.doc);
    const current = (await this.ctx.storage.get('doc')) || null;
    const merged = current ? mergeDoc(current, incoming) : incoming;
    const mergedJson = JSON.stringify(merged);
    const changed = !current || mergedJson !== JSON.stringify(current);
    if (changed) {
      await this.ctx.storage.put('doc', merged);
      await this.ctx.storage.setAlarm(Date.now() + KEEP_MS);
    }
    if (incoming.chat.length) { try { ws.send(JSON.stringify({ t: 'ack', c: incoming.chat.slice(-30).map((m) => m.id) })); } catch {} }
    const out = JSON.stringify({ t: 'doc', doc: merged });
    const sameAsSent = mergedJson === JSON.stringify(incoming);
    for (const s of this.ctx.getWebSockets()) {
      if (s === ws) { if (!sameAsSent) s.send(out); }
      else if (changed) s.send(out);
    }
  }

  async webSocketClose(ws, code) { try { ws.close(code && code !== 1005 && code !== 1006 ? code : 1000, 'bye'); } catch {} }
  async webSocketError(ws) { try { ws.close(1011, 'error'); } catch {} }
  async alarm() { await this.ctx.storage.deleteAll(); }
}
