# Lantern

A family spacecraft, 130 metres long, that you can fly around and walk through in a desktop browser.
Live address: https://spaceship.thouseef-hamza.com/

## What is in here

- `public/`: the finished site. There is no build step.
- `wrangler.jsonc`: tells Cloudflare to serve `public/` at the live address.
- `SOURCES.md`: where the science facts come from.
- `LICENSES.md`: the open source parts and their licences.

## How it goes live

Cloudflare Workers is connected to this repository.

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Build command | empty |
| Deploy command | `npx wrangler deploy` |
| Root directory | `/` |

Every push to `main` puts the new version online.

## Try it on your own computer

```
npm install
npm run dev
```

## Good to know

- It needs a computer. Phones get a short page with one picture.
- Press 4 for the blueprint. Its lines are drawn from the 3D model and live in `public/data/bp_*.bin`.
- Quality has four levels. The page picks one, and lowers the picture size by itself when the computer is slow.
- When you change a file in `public/data/`, raise the number after `?v=` in `public/js/assets.js`, because browsers keep those files for a year.
- Cloudflare takes at most 25 MiB per file. The largest file here is well under that.
