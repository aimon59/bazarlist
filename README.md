# 🛒 BazarList

A fast, offline-capable shopping list built for the bazar. Plan the trip, tick items off as you buy, and keep track of what you really spent. Works in **English and Bangla**, installs on a phone like an app, and needs **no build step**. Optional **live sharing** lets several phones edit one list together.

## Features

- **Bazar list with live totals:** total, bought, left, and a progress ring.
- **Smart add:** type `alu`, `dim` or `shak` (English or Bangla spellings) and the app picks the unit for you. Unknown products ask once and are remembered.
- **Units that match the market:** Kg, Piece, Stack, Litre, Dozen and Hali (1 hali = 4 pcs).
- **Real prices:** type the **total you paid** or the **price per unit**. Either way the other one is worked out for you.
- **Quick add and voice:** write or say `2 kg alu, a dozen dim, half kilo peyaj` to add several items at once.
- **Product photos:** attach a photo from the camera or gallery. It is remembered for that product and shows up in the list and in the shared picture.
- **Templates:** Weekly Kachabazar, Monthly Grocery Restock and Ramadan Essentials are built in. Save any list as your own template.
- **Past lists:** finished lists are grouped by week with each week's spending. Reuse any of them as a new list.
- **Price history:** every price you enter is tracked per item with a trend line and up/down arrows.
- **Live sharing:** share a code and everyone sees ticks, prices and new items as they happen, even after being offline (needs the free Cloudflare server in `worker/`, see below).
- **Share a snapshot:** download the list as a picture, share it as text, or share a link that opens a copy on another phone.
- **Backup and restore:** export everything to a JSON file and merge it back later.
- **Offline first:** everything is stored on the device, and the app keeps working with no connection.

## How to use it

| Do this | To get this |
| --- | --- |
| Tap the yellow **+** at the top | Open the detailed **Add item** panel |
| Tap the circle on a row | Mark it as bought |
| Tap the **৳ +** on a row | Enter its price (choose **Total paid** or **Per unit**) |
| Double-tap an item's name | Edit quantity, unit, photo, or remove it |
| Tap the **Sync** card | Start or manage live sharing |
| **⋯** menu | Download picture, share, live share, save as template, finish or delete the list |
| **বাং / EN** button | Switch language |

## Run it locally

Open `index.html` in a browser, or serve the folder (needed for install-as-app and offline use):

```bash
python3 -m http.server 8123
# then open http://localhost:8123
```

## Put it on GitHub Pages (free hosting)

1. Create a new repository on GitHub (for example `kachabazar-list`).
2. Upload **all the files in this folder**, keeping the `icons`, `worker` and `tests` folders as they are (drag and drop in the browser works, or use `git push`).
3. In the repository go to **Settings → Pages**. Under **Build and deployment** choose **Deploy from a branch**, pick the `main` branch and the `/ (root)` folder, then **Save**.
4. After a minute the app is live at `https://YOUR-USERNAME.github.io/kachabazar-list/`.

### Install it on your phone

- **Android (Chrome):** open the site, then ⋮ menu → **Install app** (or **Add to Home screen**).
- **iPhone (Safari):** open the site, then Share → **Add to Home Screen**.

## Live sharing (optional)

Live sharing needs a tiny server. The one in [`worker/`](worker/README.md) runs on Cloudflare's free plan and takes about five minutes to deploy. The guide there covers deploying it, connecting the app, and how to use it. Until a server is set up, the **Sync** card simply asks for the server address.

## Your data

Everything is saved in your browser's local storage on your own device. Lists you share live are also kept on your Cloudflare server so other phones can reach them. Clearing the browser's site data deletes your lists, so use **Lists → Backup** now and then. **Restore** merges a backup into what is already there and never deletes anything.

## Browser notes

- Voice input uses the browser's built-in speech recognition (Chrome, Edge and Safari). It needs the page to be served over HTTPS (GitHub Pages is) and a microphone permission. Where it is not supported, typing still works.
- Fonts (Outfit, DotGothic16, Hind Siliguri) are loaded from Google Fonts the first time and then cached for offline use. Without them the app falls back to your system fonts.

## Project structure

```
index.html              the whole app (HTML, CSS and JavaScript)
config.js               address of your live-sharing server (optional)
manifest.webmanifest    install-as-app settings
sw.js                   service worker for offline use
icons/                  app icons
worker/                 live-sharing server (Cloudflare Worker + Durable Object)
tests/                  automated tests
```

## Tests

```bash
npm install
npx playwright install chromium
npm test
```

`npm test` runs, in order: the merge logic (thousands of random checks), the whole app in a real browser (adding, pricing, editing, photos, picture download, sharing, backup, language, reloads, offline), and live sharing (several simulated phones editing one list through a local copy of the sync server, including going offline and reconnecting). Run one part with `npm run test:merge`, `npm run test:app` or `npm run test:sync`.

The live-sharing tests use a local stand-in for Cloudflare, so the first real deployment on your own account is worth a quick check: open `/health` on your Worker address, then try two phones.

## License

MIT. See [LICENSE](LICENSE).
