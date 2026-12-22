# The Heart: a recap for day 25

Status: built into the calendar, on the `heart` branch: Option A in section 1, as a zoom rather than a morph. The
standalone page at `heart/` that came before it is gone. Revised 6 December 2026. **Section 0 describes what is built;**
sections 1 to 11 are the design as it was worked out, and where they differ, section 0 wins.

On Christmas Day the calendar ends in a heart **cut like a gemstone from 24 flat panes of colored glass**, one for
each day so far. You can turn it in your hands, look at any pane straight on, and lift it to see that day's tarot card
through the glass. Inside, glowing **heartstrings** join the days whose messages belong together. They all meet at a
small light in the middle, the **AV node**. **Open the heart**, and the panes float apart around the node. The node, day
25, then **opens into a letter**.

What the prototype tried, and what we kept:

| Tried | Result |
|---|---|
| An anatomical heart (ventricles, atria, vessel stumps) | Too complex. Replaced by a stylized heart. |
| Each day's face cut into 9–14 small pieces of glass | Read as a cartoon mosaic. Dropped. |
| Each day a single curved patch of a smooth heart | Looked like glass, but the faces weren't flat polygons. |
| 24 flat polygons found by optimizing a smooth heart | Flat, but at 24 faces it read as a cut rock, not a heart. |
| A heart-cut gem: 10-corner heart outline, two crowns, 24 triangles | A heart from the front, but its triangle fans didn't follow the heart's own lines. |
| **The sketched cut: a 10-sided outline, a smaller heart on each side joined to it by a ring of 10 trapezoids, split down the middle by a raised ridge** | **Kept.** A heart from any side; every face flat and convex by construction. |

The look comes from the stained-glass head in the reference photo: deep colored glass, thin dark lead, light coming
through from behind.

---

## 0. As built

**Getting there.** On December 25 the star opens into the heart instead of a card: tap the centered star, press Open
on it, or follow a `#/heart` (or `#/day/25`) link. The camera glides in to the star (1.9 s, easing in and out) while
the tree leans its top in toward you (up to 0.32 rad about its base, done by the swap), fades, and the star
flares until it fills the screen. Under the flare the heart takes the star's place,
**closed, at home**: facing you, upright, with Virgo lowered to stand behind it. The flare dies away around it. Past
halfway the tree isn't drawn at all, which also spares the glass from drawing it again behind every pane. No
loading screen: the heart's code is a small chunk and its cards load as they're shown.

**The sky holds still against the heart.** Turning the heart, by hand or by Rotate, turns the sky with it.

**Back to the tree.** The Tree button (top left), Escape, the back gesture (the heart is `#/heart` in the history), or
pinching in (scrolling down) on a closed heart. The camera pulls back, the heart shrinks into the star, the tree
fades back in.

**The tools** (top right, where the view switch sits on the tree):
- **Home** turns the heart back to face you.
- **Rotate** goes home, then turns slowly round by itself (40 s a turn), open or closed, like the tree in drift.
  While it rotates, nothing on it can be tapped or dragged; opening and closing still work.
- **See everything** opens and closes the heart.

Otherwise the heart stays where you leave it: drag to turn it, and it coasts to a stop.

**Opening and closing.** Spread two fingers to open, pinch to close; the panes follow the fingers, and a third of the
way commits. On a computer, scroll up (or pinch a trackpad) to open and down to close; the wheel waits for a pause
between steps, so a trackpad's momentum doesn't close the heart and leave it in one go. Keys `+` and `-`. The panes
float out and back in 0.75 s, starting and landing gently. The hint reads *Scroll up to see everything* (*Pinch out to
see everything* on a phone); open, *Choose a memory to revisit, or the light at the center*.

**Cards.** Tap a pane, open or closed: it turns square to you and lifts, its card showing through clear glass. Tap it
again: the card leaves the pane and flies out exactly as from an ornament (the same card, flip and message), and
comes back to the pane when it's closed. The light at the center is a star, warm white like the tree's: a bright core and four short rays
(fainter diagonals between) in a soft yellow glow, kept gentle, with a faint heartbeat. Closed, it is drawn over the
glass to shine through it; open, it is drawn among the cards, so a card in front hides it, and its glow is softer; the
two cross-fade as the heart opens. While a day is focused it dims to a third. It opens day 25's card, the letter. The
arrow keys step through the panes and Enter opens one.

**Look.** Panes seen from inside (the far side) are dimmed to 68%, the glass has only soft glints, and the backs of
the cards are dark, so the near side leads. The heartstrings run from face to face, a dim thread when closed and a
soft glow when open; the lines from the light to every pane are gone. Which days they join, and the topic words they
carry, come from `content/heartstrings.json` (one tree, picked by `npm run strings`), not from front matter as in
section 6. Hovering a string lights its topic; clicking keeps it lit.

**Code.** `src/scene/heart/`: `model.ts` builds the panes, cards, light and heartstrings (plain three.js), with each
pane's color and its card's fit written out as constants; `Heart.tsx` places it on the
star, moves the camera, and takes the input while the heart is in front; `state.ts` holds the per-frame values the
camera, star, sky and bloom read. `src/scene/treeFade.ts` lets the tree's materials fade. `heart.json` comes from
`scripts/make_heart_gem.py`. The calendar draws without tone mapping, so the glass and cards apply the ACES curve in
their own shaders, and the bloom keeps to the brightest light while the heart is in front.

---

## 1. Getting there: two options, both kept open

Whichever we choose, the heart's scene, geometry and shaders load on demand once day 25 is unlocked, so the tree's
first load doesn't get heavier.

### Option A: the tree morphs into the heart (same page)

On Christmas Day, opening the star starts a transformation:

1. The camera pulls back to see the whole tree. The garland's light runs up to the star one last time.
2. The 24 ornaments lift off the tree and fly to the 24 pane positions. Each turns into its pane as it lands, taking
   that pane's color: the ornament becomes the glass.
3. The garland unwinds and pulls inward, becoming the heartstrings.
4. The star sinks to the middle and becomes the AV node.
5. The tree's trunk and the sky fade back. The heart settles on Home.

The calendar's own views and controls (the day strip, `?test`) carry over. A "Back to the tree" button runs the morph
backwards.

| For | Against |
|---|---|
| One continuous story: the year's tree literally becomes the heart. | The most work: a choreographed morph between two scenes, tested on phones. |
| No new address to share; `#/heart` deep links work like `#/day/7`. | The heart's code ships with the calendar (lazy-loaded, but in the same build). |
| Shares the content, the reader, the analytics and the deploy. | A bug in either scene can affect the other. |

### Option B: the heart is its own site

The heart lives at its own address: a second page of the same repository, for example
`peachie-codinson.github.io/comet-tree-advent/heart/`, or a separate repository. Day 25's card ends with a link to it,
or the star opens it directly.

| For | Against |
|---|---|
| Simplest to build, test and change; it can't break the calendar. | A page load breaks the spell. A fade or matching intro softens it, but it isn't a transformation. |
| Can be shared on its own, as a gift. | Needs its own guard so it doesn't show before the 25th. |
| A second Vite entry in the same repo still shares content, cards and deploy. | Two places to keep in step: the content schema, the card art, analytics. |

**A middle path:** build the heart as its own entry (Option B's isolation), and have the calendar play a short version
of the morph (ornaments flying to the center, a flash) before it moves to the heart's page. If the full morph later
seems worth it, the heart's code is already self-contained.

### Either way

- **Links.** `…/heart`, or `#/heart` in Option A. Add `/7` to open focused on day 7's pane, and `/letter` to open the
  letter. Before day 25 is unlocked these fall back to the tree.
- **Testing.** `?day=25` or the `?test` slider at 25 unlocks it. `?test` also gets a "Go to the heart" button.

## 2. The shape: a heart-cut gem

### 2.1 Construction

- **Base (girdle):** a flat 10-sided heart, its corners on the classic heart curve. Each half has two parts: the
  **arch**, 3 edges from the cleft over the lobe to where it turns, and the **curve** down to the point, 2 edges. The
  arch's corners are fixed (at t = 0.861, 1.272, 1.693 on the curve), chosen by eye: spreading them for even areas
  gave the lobes too much curvature. The
  classic curve runs almost straight from the turn to the point, so a corner placed on it leaves the two curve edges
  looking like one. The curve's middle corner is pushed out from that straight line by 0.11 of its length, so the
  curve visibly bends.
- **The smaller heart:** on each side (front and back) stands a smaller copy of the outline, about half its size,
  matched corner to corner with the base. Each base edge and its smaller edge make one four-sided face: a ring of
  **10 trapezoids** per side.
- **The ridge:** the smaller heart is split down the line of symmetry into its two halves, two six-sided faces. The
  middle line stands clearly proud of the rest (0.17 of the half-width), so the face reads as convex: a ridge
  down the middle of the heart.
- **Count:** 10 trapezoids + 2 halves = 12 faces per side, so **24 in all**.
- **Flat by construction:** the smaller heart is where rays from one point on the axis, in front of the heart, through
  the base corners meet two gently tilted planes (one per half) that meet along the middle line. A base edge, its
  smaller edge and that point lie in one plane, so every trapezoid is exactly flat; each half lies in its tilted plane,
  so it is flat too. The halves are convex because the curve's middle corner bends outward; the generator checks it.
- **Areas:** only the curve's middle corner and the smaller heart's size are tuned toward equal areas. The two halves
  are 1.0 of the mean, the arch's ring faces 0.80–0.87 and the curve's 1.24: the shape wins over even areas here.
  The depth (0.4 of the half-width), the ridge and the curve's bend are fixed to the sketch, not tuned: left free, the tuning
  evens out the areas by flattening the ridge and sliding the smaller heart off-center.

### 2.2 Made once, offline

Generating the heart is a one-time step. `scripts/make_heart_gem.py` (Python with numpy and scipy; it runs in a
few seconds) writes `heart.json`. That file holds each day's polygon, normal and centroid, plus the node's position.
The site only reads it and never computes the shape. Fixed seeds make it come out the same every time.

The generator and the site's tests check:

- 24 faces
- each face flat, convex and outward-facing
- areas within 0.75–1.3 of the mean
- no two panes crossing at any point while the heart opens
- each day sharing an edge with the next
- every face visible from its anchor

### 2.3 Day order

Left and right as seen from the front.

1. Days 1–2 are the front's smaller heart: its left half, then its right half.
2. Days 3–7 run down the front ring's right side, from the cleft to the point.
3. Days 8–12 climb the front ring's left side, from the point back to the cleft.
4. Day 13 is over the edge at the cleft, on the back. Days 13–17 run down the back ring's left side to the point, and
   days 18–22 climb its right side to the cleft.
5. Days 23–24 are the back's smaller heart: right half, then left half.

Each day shares an edge with the next, so the order traces one unbroken path over the glass: the front heart, around
the front, around the back, and into the back heart.

### 2.4 Anchors

Each pane's anchor is the heart orientation that puts the pane square to the camera, with the heart's up as near
screen-up as it can be. A pane is never upside down when focused.

## 3. Looking at it: three views

The heart has its own three-way switch, the same pill as the tree's, in the same corner. Its view is remembered
separately and starts on **Home**.

| Position | Name | What it does |
|---|---|---|
| Left | **Drift** | The heart turns slowly by itself and beats (3.3). Nothing opens on a tap. Leaving Drift settles on the pane nearest the camera. |
| Middle | **Home** | The heart rests upright, seen from the front. A drag turns it, and letting go springs it back home. Tapping a pane still focuses it. |
| Right | **Free** | Turn it any way, freely. It keeps the spin you give it and slows to a stop wherever it is. With **Lock on**, letting go settles on the nearest pane instead, as the tree settles on the nearest day. |

### 3.1 Turning it in Free (as in the prototype)

- **Dragging** turns the heart like a trackball under your finger. The camera never moves; the heart turns.
- **Letting go**, with Lock on off (the default): the heart keeps turning at the speed you let go, slowing to a stop
  in about a second, and stays at whatever angle it stops.
- **Lock on** is a pill in the bottom-left corner (a ring with crosshairs; a dot fills it while on). With it on,
  letting go projects the turning speed 0.25 s ahead (capped at about 120°), picks the pane facing the camera most
  squarely, and eases the heart to that pane's anchor. Switching it on settles the heart at once.
- **Home** is a pill beside it (a heart outline). It lets go of any focus and eases the heart back to its home pose:
  upright, facing you, the front's inner heart in the middle.
- **Arrow keys** go to the neighboring pane in that direction on screen. **[ and ]** and the day strip go to the
  previous and next day.

### 3.2 Switching views

A switch never jumps; the heart eases to its new pose along the shortest turn.

The heart always turns about the AV node, so the light at its center stays still however the heart is turned. Only
focusing a pane slides the heart to center that pane.

### 3.3 Heartbeat

The light at the center beats at about 60 beats per minute, lub-dub, and the prototype already does this. In the
build, the panes swell slightly with it (1.5%, then 1%), and a spark runs down each heartstring on every beat. With
reduced motion there is no beat and no Drift spin.

## 4. The glass

Each pane is one piece of glass on three's physical material:

- **One color per pane,** from ten colors pulled from photos of real stained glass (a mosaic sculpture, leaded rondels,
  glass horses), then made pastel and bright: each keeps its hue at no more than 70% saturation and 64% lightness.
  (Full-strength, they read too heavy.) Warm glass leads, as it does in the photos; violet and magenta are accents.
  Shares of the 24 panes, by the photo colors they come from:
  - 3 each: ruby `#e0352a`, orange `#e8761f`, amber `#f2a422`, blue `#1a7ee6`
  - 2 each: olive gold `#d8cc2a`, lime `#9ccc24`, emerald `#18c896`, turquoise `#18b0cc`, cobalt `#3a2ed0`,
    magenta `#d42e6c`
  - Faces that share an edge never repeat a color, should differ clearly in lightness, and avoid near-identical hues.
    A short seeded search over the edge-sharing pairs picks the arrangement, so it comes out the same every time.
    (Golden-ratio hues, tried first, let neighbors such as days 16 and 24 land on the same lightness; an eight-color
    palette of our own read as unbalanced.)
- **Refraction:** each pane bends and tints what's behind it (index of refraction 1.52). The heartstrings and the node
  show through, shifted and colored by the pane in front.
- **Reflections:** soft reflections of a dim studio environment, and a highlight from a key light.
- **Lit from within:** a little of each pane's own color glows, more where it faces you.
- **Surface:** a faint hammered ripple that wobbles the reflections.
- **Lead:** a fine, half-strength line of dark lead along every edge, so the edges don't outshine the glass; the same width at any zoom, with no blobs at the corners.

The strings and the node are opaque objects, so the glass can refract them. They glow through Bloom.

## 5. Focus, hold, and the card under the glass

The tree's rule carries over: **the first tap turns to the day, and a tap on the day already in front opens it.**

1. **Focus:** tap a pane. The heart turns it to its anchor and zooms in, and the rest dims to 45%.
2. **Hold:** in Free, press and hold any pane for 0.35 s without moving.
3. **The card under the glass:** focusing or holding lifts the pane 0.12 toward you and grows it 10%, which covers the
   gap it leaves. That day's tarot card appears just behind it, **centered on the pane** (on its area centroid, so the
   margins are shared out evenly) and **zoomed** to 1.2 times the largest card that fits there, so only the
   card's corners are trimmed and its title shows. (1.55 filled the pane but clipped titles.) Past the card's edges there is
   no card at all: the pane is see-through glass in its own tint there. The glass turns clear and smooth, keeping 30% of
   its tint, so the card reads sharply through it.
   - **Seen from behind,** as half the cards are when the heart is open, a card shows the same picture as if through
     its pane's colored glass: 35% picture, the rest the pane's color, softened a little. The open heart gets a bright
     near side and a deep far side from a single pane. (A real second pane behind the card was tried: its outline
     showed as a second layer, and since three.js glass can't see through other glass, the far side went opaque.)
   - The card is drawn opaque, with its margin cut away rather than faded: the glass refracts only opaque things
     behind it, so a see-through card would vanish behind the pane.
   - The faces that narrow to the heart's point (days 7, 8, 17 and 18) would clip the bottom of a centered card,
     where its title is, so those cards sit 10% of their height higher.
   - The wide ring faces fit a card best on its side, so each card has its own angle. **Focusing turns the heart so
     the card reads upright**, even if the heart is then tilted. A hold doesn't turn the heart.
4. **Letting go** sets the pane back: lifting your finger after a hold, or a drag, a tap outside, Escape or Back after
   a focus.
5. **Open:** tapping the focused pane opens the day's card and message in the existing reader.

## 6. Heartstrings

The real heartstrings, the chordae tendineae, are the cords inside the heart that hold its valves. Here they are glowing
threads between days whose messages belong together.

- **Data:** each day's front matter can list the days it is tied to, each with an optional note:

  ```yaml
  heartstrings:
    - 3
    - day: 17
      note: "Same song, two years apart"
  ```

  Ties go both ways. The build checks the numbers and fails on a typo.
- **Drawing:** a thin glowing tube from inside one pane to inside the other, bending toward the node (pulled 60% of the
  way), so all the strings pass near the middle.
- **Number:** looks best with 8–20. The build warns at 40 or more.

## 7. Opening the heart

### 7.1 The indicator

**Open the heart** is a pill in the corner, next to the view switch. Its icon is a small heart in two halves around a
dot of light; the halves part slightly on hover, and stay parted while the heart is open. The label changes to
**Close the heart**. A pinch outward, or a double-tap on empty space, does the same.

### 7.2 The motion

Every pane floats out from the node by 0.62 of the heart's radius, keeping its facing. It moves along the line from the
node to its centroid. The gap between the front and back halves then matches the gaps between neighbors on the same
side (an earlier lean, front panes forward and back panes back, opened that gap about a third wider than the rest). (Moving along the pane's own normal sent the two faces beside the cleft, which face each
other, flying through one another.) Checked across the whole motion, no two panes cross; the site's tests should keep checking it.

- **Together:** all 24 panes burst out at once.
- **Easing:** fast out, gentle landing (cubic ease-out). Opening or closing takes 0.6 s.
- **Camera:** pulls back to fit the opened heart.
- **All the cards:** every pane lifts as it does when held: it turns clear, and that day's card appears behind it.
  The opened heart is the whole calendar at a glance. Closing puts the cards away.
- **Threads:** thin threads tie each pane back to the node. The heartstrings stretch between the panes, with nothing
  in the way.

Focus and hold work the same while open; letting go leaves the pane's card showing. Closing reverses the motion.

## 8. The letter at the center

The node is day 25. When the heart is open, **tapping the light opens a letter**: day 25's message.

- **What it looks like:** sealed paper that unfolds out of the light, tipping up from flat and growing (0.9 s), over a
  darkened scene. It has a wax seal, the day's title and the message. "Fold it away" closes it.
- **What it holds:** `content/days/25.md`, rendered by the same Markdown pipeline as every day, so it can hold
  pictures, a video or a song. The letter is styled as paper, not as the card reader.
- **Closed or open:** while the heart is closed, the glass is in the way, so the light can't be tapped. Opening the heart
  is the way in, and the hints below lead there.
- **Hit area:** the light has a hit area about four times its size, so it's easy to tap between the panes.

### 8.1 Hints

There are three, each gentle and each shown once:

1. **The light shows through.** While the heart is closed, the node beats, lub-dub, and its glow shows through the
   panes, refracted. Something is clearly inside.
2. **A note.** After the viewer has looked at three days, or after 25 s, a small paper note appears above the Open
   the heart pill: *"There's a light at the heart's center. Open the heart to reach it."* The pill takes on a slow,
   warm glow in time with it. Both go away once the heart is opened.
3. **The light.** Once the heart is open, the light grows a little, and the caption says *"Something glows at the
   center. Tap the light."* Nothing else floats at the center: the light itself is the way in.

With reduced motion the glow stays still, but it still shows.

## 9. Fallbacks and access

- **No WebGL:** a flat heart outline holds 24 day buttons in the day order, colored like their panes. SVG curves draw
  the heartstrings, and a sealed letter in the middle is day 25.
- **Screen readers:** a hidden list of 24 buttons, each like "Day 7, Intertwined, tied to days 3 and 17", then "The
  letter, day 25". The Open the heart pill is a toggle button (`aria-pressed`), and the letter is a dialog.
- **Reduced motion:** no beat and no spin. Opening and closing, and the letter, fade instead of moving.
- **Analytics** (GoatCounter): `heart-open`, `heart-explode`, `heart-letter`, and `heart-face-N` for each day opened
  from the heart.

## 10. Build plan

| Step | What |
|---|---|
| 1 | Port the shape script; JSON and the checks in 2.2 |
| 2 | Scene: the glass panes, lead, node and strings |
| 3 | Turning: trackball, settling, the three views, keyboard and day strip |
| 4 | Focus and hold, the card under the glass, opening through the existing reader |
| 5 | Opening the heart, the indicator, the letter and its hints |
| 6 | `heartstrings` front matter, its checks, and the editor |
| 7 | Getting there: the morph (A), its own page (B), or the middle path |
| 8 | Fallback, screen-reader list, reduced motion, analytics, e2e test |

The prototype already covers steps 1, 2, 4 and 5, and the Free view of step 3.

## 11. Open questions

1. **How to get there:** the morph (A), its own site (B), or the middle path?
2. **Who writes the heartstrings:** only you, by hand, or should the build suggest some for you to accept?
3. **Day numbers on the panes:** etched faintly all the time, or only shown on focus?
