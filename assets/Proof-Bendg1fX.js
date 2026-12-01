import{$ as e,B as t,C as n,F as r,G as i,H as a,I as o,J as s,K as c,L as l,M as u,N as d,P as f,Q as p,R as m,U as h,V as g,W as _,X as v,Y as y,Z as b,et as x,nt as S,ot as C,q as w,tt as T,v as E,z as D}from"./index-D0A28ras.js";import{n as O,t as k}from"./Reader-uhLHuwt3.js";var A={title:`Everything a message can hold`,art:`art/01.webp`,artAlt:`The Fool, from the Rider-Waite-Smith tarot`,body:`<!-- ================================ TEXT ================================ -->

Plain text is a paragraph. Leave a blank line between paragraphs.

*Italics*, **bold**, ***both***, ~~crossed out~~, \`typewriter\`, and a [link that opens in a new tab](https://example.com).
End a line with a backslash\\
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

<!-- Also youtu.be/ID, /shorts/ID and /live/ID. Add &t=42 (or ?t=1m30s on youtu.be) to start at a time. -->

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

<!-- The video from the header's "youtube" field always comes last, below everything. -->`,youtube:`M7lc1UVf-VE`,youtubeStart:42,accent:`#E8B04B`,ornament:`bauble`,pattern:`dots`},j=E(),M=Object.assign({"../../content/art/01.webp":S,"../../content/art/02.webp":T,"../../content/art/03.webp":x,"../../content/art/04.webp":e,"../../content/art/05.webp":p,"../../content/art/06.webp":b,"../../content/art/07.webp":v,"../../content/art/08.webp":y,"../../content/art/09.webp":s,"../../content/art/10.webp":w,"../../content/art/11.webp":c,"../../content/art/12.webp":i,"../../content/art/13.webp":_,"../../content/art/14.webp":h,"../../content/art/15.webp":a,"../../content/art/16.webp":g,"../../content/art/17.webp":t,"../../content/art/18.webp":D,"../../content/art/19.webp":m,"../../content/art/20.webp":l,"../../content/art/21.webp":o,"../../content/art/22.webp":r,"../../content/art/23.svg":f,"../../content/art/24.svg":d,"../../content/art/25.svg":u}),N=Object.values([A])[0],P={...N,day:0,artUrl:M[`../../content/${N.art}`],color:C(1,N.accent)};function F(){return(0,j.jsxs)(`main`,{className:`proof`,children:[(0,j.jsx)(`h1`,{children:`Proof: all 25 cards`}),(0,j.jsxs)(`section`,{id:`proof-template`,className:`proof-template`,children:[(0,j.jsxs)(`p`,{className:`proof-label`,children:[`Template `,(0,j.jsx)(`span`,{children:`content/TEMPLATE.md: every kind of content, to copy from`})]}),(0,j.jsxs)(`div`,{className:`proof-pair`,children:[(0,j.jsx)(`div`,{className:`face front`,children:(0,j.jsx)(k,{day:P,eager:!1})}),(0,j.jsx)(`div`,{className:`face back`,children:(0,j.jsx)(O,{day:P})})]})]}),(0,j.jsx)(`ol`,{children:n.map(e=>(0,j.jsxs)(`li`,{id:`proof-${e.day}`,children:[(0,j.jsxs)(`p`,{className:`proof-label`,children:[`Day `,e.day,` `,(0,j.jsxs)(`span`,{children:[`content/days/`,String(e.day).padStart(2,`0`),`.md`]})]}),(0,j.jsxs)(`div`,{className:`proof-pair`,children:[(0,j.jsx)(`div`,{className:`face front`,children:(0,j.jsx)(k,{day:e,eager:!1})}),(0,j.jsx)(`div`,{className:`face back`,children:(0,j.jsx)(O,{day:e})})]})]},e.day))})]})}export{F as default};