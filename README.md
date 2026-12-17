# The Memory Protocol: portfolio of Amal Kurian Tomy

An Assassin's-Creed-inspired, game-style portfolio. It's a static site with no build step and no server, and it also works when you double-click `index.html`.

All artwork, sound and 3D models are original and generated in code: SVG, Canvas, Web Audio and three.js. There are no audio files and no downloaded 3D models.

## Edit your details

Almost everything personal lives in **`js/config.js`**:

| Field | Used by |
|---|---|
| `identity` | name, role, city: HUD, console, Quick view, printable dossier |
| `status` | the green "open to…" line (`available: false` turns it grey) |
| `education` | Quick view, dossier, console `education` |
| `projects` | the five shops in *The Streets*, Quick view, dossier, console `projects` |
| `arsenal` | skills list in Quick view and dossier |
| `weather` | coordinates for the live weather (Open-Meteo, no key needed) |
| `hideRepos` | repos hidden from the live Vault / console scan |

Page text such as chapter titles and captions is in `index.html`.

## Publish (GitHub Pages)

1. Push this folder to a repository, for example `AerisWispX.github.io`.
2. On GitHub, open **Settings → Pages** and set the source to the `main` branch, `/root`.
3. The site appears at `https://<user>.github.io/`. Once it's online, `404.html`, the share card (`assets/og.jpg`) and the install manifest start working.

Don't publish `_source/`, which holds the uncropped original photo, or `_old-version/`. Add both to `.gitignore`, or move them out of the folder.

## Chapters

The section menu on the left shows them in order. Chapters marked 3D load three.js only when you scroll close to them.

| | Chapter | What it is |
|---|---|---|
| I | Subject | hero, red smoke, banners |
| II | Codex | about, skills |
| III | War at Sea (3D) | you captain a ship in a night storm; mouse steers, click fires |
| IV | Origins | chalkboard school days in Pala |
| V | Eagle's Flight (3D) | fly over the Kerala backwaters past Pala, Carmel and BVM |
| VI | Voyage | ship sails the map from Pala to Bengaluru |
| VII | Open Waters (3D) | sailing a galleon, dawn to dusk |
| VIII | Core | particle face that morphs |
| IX | Memories | projects scroll sideways |
| X | The Streets (3D) | rooftop leap of faith into a hay cart, a night market of project shops, bell-tower climb and viewpoint |
| XI–XXI | Armada, Vault, Forge, Training, Free Run, Ascent, Leap, Creed, Bureau, Animus OS, Contract | mini games, live repos, credits |

## Keys

| Key | Action |
|---|---|
| `E` | Eagle Vision (also works in the 3D chapters) |
| `V` | Quick view: the whole portfolio on one page |
| `F` | Free roam in *The Streets* (WASD / arrows, Shift to run, Space to jump, drag to look, Enter opens a shop, Esc leaves; collect the 5 hidden memory fragments) |
| `Q` | Weapon wheel / fast travel |
| `J` | Journal (achievements, feathers) |
| `/` | Console (`help` lists every command) |
| `P` | Photo mode |
| `M` | Sound mixer |
| `?` | All keys |

## Files

- `js/main.js`: core: loading screen, smooth scroll, HUD, sound engine base.
- `js/score.js`: procedural music and ambience per chapter (Web Audio).
- `js/actor.js`: motion-captured characters (dressed in code), plus loaders for the packed 3D models and textures.
- `js/figure.js`: the older code-built hooded figure, used only if the models fail to load.
- `js/helm.js`, `js/kerala.js`, `js/ocean.js`, `js/streets.js`: the three.js chapters.
- `js/extras.js`: achievements, feathers, Journal, console.
- `js/quick.js`: Quick view.
- `vendor/`: GSAP, ScrollTrigger, Lenis, three.js (r160), all local so the site works offline.
- `vendor/three-gltf.js`: three.js's glTF loader, SkeletonUtils and meshopt decoder, repackaged as a plain script.
- `assets/3d/`: 3D assets stored as base64 inside `.js` files, so they also load when `index.html` is opened straight from the folder (browsers block loading model files that way). All are CC0, free to use with no credit required:
  - `hero.js`, `female.js`: Quaternius mannequins with 26 moves from the *Universal Animation Library* 1 and 2 (quaternius.com).
  - `ship.js`, `crate.js`, `barrel.js`: Poly Haven models (polyhaven.com), compressed and with WebP textures.
  - `tex-streets.js`: Poly Haven cobblestone, plaster and stone textures for The Streets.
  - `tex-kerala.js`: Poly Haven clay roof tiles, used for the Kerala roofs and The Streets.
  - `tex-helm.js`: Poly Haven deck planks and weathered wood, used for the ship in War at Sea and the timber in The Streets.
  - `hawk.js`: "Hawk Lp Rigged" by Sherkiz on Poly Pizza (poly.pizza/m/RkN6MEbP6g). Its licence is **CC-BY 3.0**, so keep the credit line in the end credits.
- `assets/audio.js`: real field recordings from Wikimedia Commons, all public domain or CC0. They include sea waves on a pebble beach, howling wind, rain and thunder, seagulls, morning birdsong, a river, a crowd, and a creaking chair slowed down to sound like a ship's timbers. Each one is trimmed, levelled and turned into a seamless loop. They load only when a visitor switches sound on, and `js/score.js` layers them over the generated ambience for each chapter.
- `js/tink3d.js` + `assets/3d/tink.js`: Aeris's main body, "Tinker fairy" by VerdantTakin7521 on Sketchfab (**CC-BY 4.0**, credited), reduced from 1.2 M to about 49 k triangles. It has no skeleton, so a shader beats her wings and the whole body leans, banks, twirls and breathes. Re-dyeing her leaf colours gives her different dresses.
- `js/pixie3d.js` + `assets/3d/pixie.js`: Aeris's 3D body, "Pixie (Steam Fairy)" by 3dworldz on Sketchfab (**CC-BY 4.0**, so keep the credit in the end credits). It's a rigged model: the code beats her wings, poses her arms and legs, blinks her eyelids, opens her jaw and moves her hair. The original download is in `_source/` (not published).
- `assets/3d/gown.js`: Aeris's flower ball gown, "Princess Fairy Tinkerbell Inspired Clothes" by Princess Gowns on Sketchfab (**CC-BY 4.0**, credited). Her other outfits are recolours of her own dress. She changes outfits every minute or two, or on demand with the console command `dress`.
- `js/fairy.js`: Aeris, the wisp companion, an original chibi fairy drawn in code. She flies around the page on her own, follows as you scroll, lands on headings, buttons and cards to type on a tiny laptop, read, sip tea or nap, and gives one short tip per chapter. Press **B** or type `fairy` in the console to send her home or call her back.
- `js/flow.js` + `css/flow.css`: draw a single golden thread down the whole site. It's solid above where you are and faint ahead, swings across the screen at each chapter change (inside a soft shadow band that hides the seam), and lights a diamond at the start of each chapter. The 3D chapters also smooth their scroll position and camera, so camera moves between story beats glide instead of jumping.
- `js/post.js` + `vendor/three-post.js`: film-style post-processing (bloom, colour grade, vignette, grain). It's switched off on phones and low-power devices.

  Each chapter only loads its own models when you scroll near it.

The 3D chapters automatically lower their quality on phones and low-memory devices, and visitors with "reduce motion" switched on get calmer animation.
