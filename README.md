# hossein.online

Der Code meiner Website [hossein.online](https://hossein.online), mit **Helios**, dem kleinen KI-Assistenten, der dort Fragen beantwortet. Reines HTML, CSS und JavaScript, ohne Framework und ohne Build.

*The code of my website [hossein.online](https://hossein.online), including **Helios**, the small AI assistant that answers questions there. Plain HTML, CSS and JavaScript, no framework and no build step.*

## What is in here
- `index.html`, the other pages, and `en/` for the English version
- `js/galaxy.js`: the living background (WebGL 2); `js/gears.js`, `js/drone.js`: the moving gears and the 3D drone
- `js/manager.js`: the SysSnap Manager to click through, with invented PCs
- `worker/`: Helios, a small program at Cloudflare
- `js/helios-chat.js`: the chat window

## How Helios works
1. The facts in `facts/hossein.md` are split into topics and turned into vectors.
2. For every question the topics that fit best are looked up (RAG).
3. An open language model at Cloudflare Workers AI answers from those topics only. If the answer is not there, Helios says so.

Built in: a limit of questions per visitor, a check that only the website itself may ask, and a maximum length. Questions and answers are not saved.

## What is left out on purpose
My CV, photos and film, the pages "About me" and "Resume", and the real text Helios knows about me. That is why some links and pictures are missing in this copy, and `facts/hossein.md` holds an invented person.

## Try it
- Pages only: open `index.html`, or put the folder on any web server.
- With Helios: `npx wrangler dev` (free Cloudflare account needed), then http://localhost:8787
- Your own Helios: change `facts/hossein.md`, and the name in the instructions in `worker/helios.js`
- Test: `node --test worker/helios.test.js`

Built by Hossein Hosseini with help from Claude.
