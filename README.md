# Comet Tree Advent Calendar

A Christmas tree drawn as a comet. One ornament unlocks each day from December 1, and the star on the 25th.
Static site: Vite, React, React Three Fiber, deployed to GitHub Pages.

## Edit a day

Each day is `content/days/NN.md` plus one image in `content/art/`. Edit on github.com (the pencil, or press `.`),
commit, and the site redeploys in a minute or two. No code changes.

```md
---
title: "The first light"
art: art/01.svg
artAlt: "A small fox asleep under pine boughs"
youtube: "https://youtu.be/VIDEO_ID"
youtubeStart: 42
accent: "#E8B04B"
---

Text with *italics* and **bold**.

## A subheading
```

`title`, `art` (a path under `content/`) and `artAlt` (for screen readers) are required. `youtube` takes a link or a
bare video ID, `youtubeStart` is in seconds, and `accent` colors the ornament and the bars beside subheadings.
`ornament` picks the day's shape on the tree (`bauble`, `star`, `snowman`, `bell`, `angel`, `tree`, `gift`, `cane`)
and `pattern` a bauble's design (`plain`, `stripes`, `dots`, `swirl`, `band`, `segments`); without them each day
gets one from a mix (`src/scene/ornamentShapes.ts`).
Once a day has been read its ornament shows a mark that suits it: a sparkle on a bauble, a star inside the star,
a star on the snowman's hat, a ringing bell's rim, the angel's halo, the tree's lights, the gift's ribbon, a bow on the cane.

### Pictures, video, sound and posts

[`content/TEMPLATE.md`](content/TEMPLATE.md) has one of everything a message can hold, with notes on each; copy
from it. It renders first at `?proof`. In short:

- `![what it shows](../media/photo.jpg "caption")` on its own line: a picture, GIF, video (`.mp4`) or sound
  (`.mp3`), chosen by the file extension. Files go in `content/media/`; web addresses work too.
- A full link alone on its own line becomes the post or player: YouTube, TikTok, X/Twitter, Instagram, Spotify
  or Vimeo. Short links (`vm.tiktok.com`, `t.co`, `spotify.link`) fail the build; open them and copy the full address.

Embeds load only once the card is turned over, so they never slow the flip.

Art is 300:527, the shape of the tarot scans (`CARD_ASPECT` in `src/config.ts`): WebP under 180 KB, or SVG. A missing field, bad link or missing image fails the build
and names the file, so a typo never ships.

Days 1-22 are the Major Arcana of the Rider-Waite-Smith tarot (Pamela Colman Smith, 1909), and days 23-24 its Three
and Ten of Swords, converted from the scans
in `content/Cards-png/` by `npm run cards`, which also makes the card back (`content/card-back.webp`) from
`cardback_2.jpg` or `cardback.jpg`. That folder is not committed. Day 25, The Heart, is a vector card drawn by `npm run deck` (`scripts/make-deck.mjs`); `npm run deck -- --options` also draws alternative designs for it into `docs/card-25-options/`. The messages are still placeholders. `npm run placeholders` recreates only missing files.

The heartstrings inside the day-25 heart come from `content/heartstrings.json`. Under `topics`, each topic is one word
with the days it touches. Under `strings` is one tree joining all those days, picked by `npm run strings`
(`scripts/heartstrings.mjs`; run it after changing topics): a string joins two days that share a topic and carries every
topic they share, and the tree keeps the most topics on any string as low as it can, then shows as many topics as it
can. Hover a string (or tap it on a phone) to light up one topic's strings and name their days; a string with two
topics shows each in turn.

## Check your work

| Address | What it does |
| --- | --- |
| `?preview` | Unlocks all 25 days |
| `?proof` | The template, then every card, front and back, on one page |
| `?day=N` | Pretends it is December N |
| `?test` | A panel to pick how many days are unlocked (0-25), clear the opened marks, and open the **message editor**: type a day's Markdown and see its card live, with the build's checks |
| `?flat` | The version for browsers without WebGL |
| `#/day/5` | Opens day 5 directly, if it is unlocked |

## Run it

```sh
npm install
npm run dev      # hot-reloads Markdown too
npm test
npm run build
```

Tune the helix, camera, parallax, sky and bloom with the panel in dev builds, then paste the values into
`src/config.ts`. The year and time zone are there too.

## Deploy

The site is live at https://peachie-codinson.github.io/comet-tree-advent/.

Every push to `main`, including an edit committed on github.com, runs `.github/workflows/deploy.yml`: it installs,
tests, builds and deploys to Pages, live within a couple of minutes. Progress is under the repository's Actions tab;
a day that fails the content check fails the run, names the file, and leaves the site as it was. The workflow can
also be run by hand from that tab (Run workflow).

Before the workflow, the site was served from the `gh-pages` branch. `npm run deploy` (push `dist/` to `gh-pages`)
and `npm run pages:watch` / `pages:sync` (republish `main` from this computer) still work if Pages > Source is
switched back to "Deploy from a branch".

## Counts

With `goatcounter` set in `src/config.ts` to a [GoatCounter](https://www.goatcounter.com) site code, the live site
counts visits, and each time a day's card is opened (`open-day-7`) and turned over to read (`read-day-7`). No
cookies, and only totals, never who. Dev builds and the `?preview`, `?day`, `?test` and `?proof` views are not counted.

The date lock is cosmetic: every message ships in the bundle.

## Credits

- Milky Way: NASA/Goddard Space Flight Center Scientific Visualization Studio,
  [Deep Star Maps 2020](https://svs.gsfc.nasa.gov/4851).
- Stars: [d3-celestial](https://github.com/ofrohn/d3-celestial) 0.7.35, BSD-3-Clause
  (`public/sky/d3-celestial-LICENSE.txt`).
- Tarot: Rider-Waite-Smith deck, art by Pamela Colman Smith (1909).
- Fonts: Fraunces and Newsreader, SIL Open Font License, through Fontsource.

`scripts/build-sky.mjs` converts the sky sources.
