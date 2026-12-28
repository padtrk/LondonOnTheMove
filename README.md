# The Marauder's Map

Every London bus route, with its buses moving live. https://padtrk.github.io/LondonOnTheMove/

- `index.html`: the whole page. GitHub Pages publishes it from `main`.
- `worker.js`: fetches live bus positions, one route at a time. Runs on Cloudflare, set up by `wrangler.jsonc`.

The list of routes, their lines and their stops come from TfL each time the page opens, so new routes
appear by themselves. "Nearest first" sends the visitor's rough position to TfL to find nearby stops; it isn't
stored anywhere. The routes at the top of the list are set by `PINNED` in `index.html`. Bus positions come from the Bus Open Data Service (BODS).

The BODS key lives only in Cloudflare, as a secret on the Worker called `BODS_API_KEY`. This repo is public:
never put the key in it. If the Cloudflare account's address changes, update `WORKER_URL` in `index.html`.
