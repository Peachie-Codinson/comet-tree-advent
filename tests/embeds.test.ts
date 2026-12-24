import { describe, expect, it } from 'vitest';
import { bodyProblems, embedFor, localMedia, mediaKind } from '../src/embeds';

describe('embeds', () => {
  it('reads YouTube links, with a start time', () => {
    expect(embedFor('https://www.youtube.com/watch?v=M7lc1UVf-VE&t=42')).toEqual({ kind: 'youtube', id: 'M7lc1UVf-VE', start: 42 });
    expect(embedFor('https://youtu.be/M7lc1UVf-VE?t=1m30s')).toEqual({ kind: 'youtube', id: 'M7lc1UVf-VE', start: 90 });
    expect(embedFor('https://youtube.com/shorts/M7lc1UVf-VE')).toMatchObject({ kind: 'youtube', id: 'M7lc1UVf-VE' });
  });
  it('reads YouTube playlists, saved or as a list of videos', () => {
    expect(embedFor('https://www.youtube.com/watch_videos?video_ids=M7lc1UVf-VE,-cy_tDQPXHk,bad')).toEqual({ kind: 'playlist', ids: ['M7lc1UVf-VE', '-cy_tDQPXHk'] });
    expect(embedFor('https://www.youtube.com/playlist?list=PLabc_123')).toEqual({ kind: 'playlist', ids: [], list: 'PLabc_123' });
    expect(embedFor('https://music.youtube.com/watch?v=M7lc1UVf-VE&list=PLabc_123')).toEqual({ kind: 'playlist', ids: ['M7lc1UVf-VE'], list: 'PLabc_123' });
    // A mix is made for each viewer: only the video itself.
    expect(embedFor('https://www.youtube.com/watch?v=yGrEZkIm0AE&list=RDyGrEZkIm0AE&index=2')).toMatchObject({ kind: 'youtube', id: 'yGrEZkIm0AE' });
    expect(embedFor('https://www.youtube.com/watch_videos?video_ids=')).toBeUndefined();
  });
  it('reads TikTok, X, Instagram, Spotify and Vimeo links', () => {
    expect(embedFor('https://www.tiktok.com/@scout2015/video/6718335390845095173?lang=en')).toEqual({ kind: 'tiktok', id: '6718335390845095173' });
    expect(embedFor('https://x.com/jack/status/20')).toEqual({ kind: 'x', id: '20' });
    expect(embedFor('https://twitter.com/jack/status/20?s=20')).toEqual({ kind: 'x', id: '20' });
    expect(embedFor('https://www.instagram.com/reel/Cabc123/?igsh=xyz')).toEqual({ kind: 'instagram', type: 'reel', code: 'Cabc123' });
    expect(embedFor('https://open.spotify.com/intl-de/track/11dFghVXANMlKmJXsNCbNl?si=1')).toEqual({ kind: 'spotify', type: 'track', id: '11dFghVXANMlKmJXsNCbNl' });
    expect(embedFor('https://vimeo.com/76979871')).toEqual({ kind: 'vimeo', id: '76979871', hash: undefined });
    expect(embedFor('https://vimeo.com/123/abcdef')).toEqual({ kind: 'vimeo', id: '123', hash: 'abcdef' });
  });
  it('leaves every other link alone', () => {
    expect(embedFor('https://example.com/video/123')).toBeUndefined();
    expect(embedFor('https://x.com/jack')).toBeUndefined();
    expect(embedFor('javascript:alert(1)')).toBeUndefined();
    expect(embedFor('not a link')).toBeUndefined();
  });
});

describe('media', () => {
  it('tells pictures, video and sound apart by extension', () => {
    expect(mediaKind('../media/a.JPG')).toBe('image');
    expect(mediaKind('../media/a.gif')).toBe('image');
    expect(mediaKind('https://x.org/clip.mp4?v=2')).toBe('video');
    expect(mediaKind('../media/song.mp3')).toBe('audio');
  });
  it('finds local media however the path is written', () => {
    expect(localMedia('../media/a b.jpg')).toBe('media/a b.jpg');
    expect(localMedia('./media/a.jpg')).toBe('media/a.jpg');
    expect(localMedia('media/a%20b.jpg')).toBe('media/a b.jpg');
    expect(localMedia('https://x.org/media/a.jpg')).toBeUndefined();
  });
  it('stops the build on missing files, odd file types and short links', () => {
    const have = (p: string) => p === 'media/here.jpg';
    expect(bodyProblems('![a](../media/here.jpg "cap")', have)).toEqual([]);
    expect(bodyProblems('![a](../media/gone.jpg)', have)).toEqual(['"../media/gone.jpg" is not in content/media/']);
    expect(bodyProblems('![a](../media/notes.pdf)', have)).toEqual(['"../media/notes.pdf" is not an image, video or audio file']);
    expect(bodyProblems('text\n\nhttps://vm.tiktok.com/ZMabc/\n', have)).toEqual([
      '"https://vm.tiktok.com/ZMabc/" is a short link; open it and copy the full address',
    ]);
    expect(bodyProblems('[see](https://t.co/xyz)', have)).toHaveLength(1);
    expect(bodyProblems('<!-- e.g. ![a](../media/gone.mp4) or https://t.co/x -->\n\nhi', have)).toEqual([]);
  });
});
