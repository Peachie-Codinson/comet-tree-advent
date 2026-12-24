---
# TEMPLATE: every kind of content a day's message can hold.
# Copy what you need into content/days/NN.md (01 to 25). See it rendered at ?proof (the first entry).
# Lines starting with # are notes, and so is everything between <!-- and --> below. Neither shows on the card.

title: "Everything a message can hold"                  # required: the big heading at the top
art: art/01.webp                                         # required: the card's picture, from content/art/
artAlt: "The Fool, from the Rider-Waite-Smith tarot"     # required: describes the picture for screen readers
accent: "#E8B04B"                                        # optional: color of the ornament and the bars by subheadings
youtube: "https://www.youtube.com/watch?v=M7lc1UVf-VE"  # optional: one video at the very end of the message
youtubeStart: 42                                         # optional: where that video starts, in seconds
ornament: bauble     # optional: bauble, star, snowman, bell, angel, tree, gift or cane (days 1-24; 25 is the star)
pattern: dots        # optional, baubles only: plain, stripes, dots, swirl, band or segments
---

<!-- ================================ TEXT ================================ -->

Plain text is a paragraph. Leave a blank line between paragraphs.

*Italics*, **bold**, ***both***, ~~crossed out~~, `typewriter`, and a [link that opens in a new tab](https://example.com).
End a line with a backslash\
to break it without starting a new paragraph.

## A subheading

### A smaller subheading

<!-- One # is the title's size and becomes a ## here. Use ## and ### in messages. -->

- A bulleted list
- Another item
  - Indent two spaces to nest

1. A numbered list
2. Numbers count themselves

- [x] A checklist item, done
- [ ] One still to do

> A quote. Add more lines starting with > to keep it going.

| Day | Gift            |
| --- | --------------- |
| 1   | A small thing   |
| 2   | Another one     |

---

<!-- A line of three dashes, above, draws a divider. -->

<!-- ============================== PICTURES ============================== -->

## Pictures

<!--
  Put the file in content/media/ and write ../media/NAME. (The ../ makes it preview on github.com too.)
  On a line of its own a picture fills the width; the text in "quotes" is an optional caption.
  JPG, PNG, WebP, AVIF, SVG and animated GIF all work. Keep each under about 500 KB.
  The text in [square brackets] describes the picture for screen readers. Always fill it in.
-->

![The comet tree, lit up to its star](../media/example.webp "A caption, if you want one")

<!--
  From the web: use the picture's own address (right-click it, Copy image address).
  Pick a small version when the site offers one; this one is the 500-pixel-wide copy, not the 1 MB original.
-->

![The Fool, the original 1909 card](https://upload.wikimedia.org/wikipedia/commons/thumb/9/90/RWS_Tarot_00_Fool.jpg/500px-RWS_Tarot_00_Fool.jpg "From Wikimedia Commons")

<!-- ============================ VIDEO AND SOUND ============================ -->

## Video and sound

<!--
  The same as a picture: the file's extension decides.
  Video: .mp4 (best everywhere), .webm, .mov. Sound: .mp3 (best everywhere), .m4a, .ogg, .wav.
  Your own file:   ![What happens in it](../media/my-clip.mp4 "Caption")
  Keep videos short and small (under about 20 MB); every visitor downloads them.
-->

![A flower opening](https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4 "A video file (CC0, from MDN)")

![A dinosaur roaring](https://interactive-examples.mdn.mozilla.net/media/cc0-audio/t-rex-roar.mp3 "A sound file (CC0, from MDN)")

<!-- ============================ POSTS AND PLAYERS ============================ -->

## Posts and players

<!--
  Paste the full link from the address bar, alone on its own line, with a blank line above and below.
  It becomes the post or player itself, with an "Open on ..." link under it.
  Short links (vm.tiktok.com, tiktok.com/t/, t.co, spotify.link) cannot be read: open them first and
  copy the full address. The build stops and names the file if one slips in.
  A link inside a sentence, or written as [text](link), stays an ordinary link.
  Embed codes (<iframe>, <blockquote>, <script>) are ignored for safety. Use the plain link instead.
-->

### YouTube

<!-- Also youtu.be/ID, /shorts/ID and /live/ID. Add &t=42 (or ?t=1m30s on youtu.be) to start at a time.
     Playlists too: /playlist?list=ID, or /watch_videos?video_ids=ID,ID,ID for songs with no saved playlist. -->

https://www.youtube.com/watch?v=M7lc1UVf-VE&t=42

### TikTok

<!-- The link with /video/ in it: open the video in a browser and copy the address. -->

https://www.tiktok.com/@scout2015/video/6718335390845095173

### X (Twitter)

<!-- x.com or twitter.com, any link with /status/ in it. -->

https://x.com/jack/status/20

### Instagram

<!-- Posts (/p/), reels (/reel/). The account must be public. -->

https://www.instagram.com/p/fA9uwTtkSN/

### Spotify

<!-- A track or episode is a slim player; an album, playlist, show or artist is a taller list. -->

https://open.spotify.com/track/11dFghVXANMlKmJXsNCbNl

### Vimeo

<!-- vimeo.com/ID, or vimeo.com/ID/HASH for an unlisted video. The owner must allow embedding. -->

https://vimeo.com/76979871

### An ordinary link

Inside a sentence a link stays a link: [watch it on YouTube instead](https://www.youtube.com/watch?v=M7lc1UVf-VE).

<!-- The video from the header's "youtube" field always comes last, below everything. -->
