import { describe, expect, it } from 'vitest';
import { parseDay, youtubeId } from '../src/schema';

const ok = { title: 'T', art: 'art/01.webp', artAlt: 'A' };

describe('front-matter', () => {
  it('names the file and the missing field', () => {
    for (const key of ['title', 'art', 'artAlt']) {
      expect(() => parseDay('content/days/07.md', { ...ok, [key]: '' }, '')).toThrow(
        `content/days/07.md: missing required field "${key}"`,
      );
    }
  });
  it('rejects a bad video link, start time or color', () => {
    expect(() => parseDay('f', { ...ok, youtube: 'https://example.com/x' }, '')).toThrow('youtube');
    expect(() => parseDay('f', { ...ok, youtubeStart: 'soon' }, '')).toThrow('youtubeStart');
    expect(() => parseDay('f', { ...ok, accent: 'gold' }, '')).toThrow('accent');
  });
  it('keeps optional fields', () => {
    const extra = { youtubeStart: 42, accent: '#E8B04B' };
    const day = parseDay('f', { ...ok, ...extra, youtube: 'https://youtu.be/M7lc1UVf-VE' }, '\nHi\n');
    expect(day).toEqual({ ...ok, ...extra, body: 'Hi', youtube: 'M7lc1UVf-VE' });
  });
});

describe('youtubeId', () => {
  it.each([
    'M7lc1UVf-VE',
    'https://youtu.be/M7lc1UVf-VE?si=abc',
    'https://www.youtube.com/watch?v=M7lc1UVf-VE&t=3',
    'https://m.youtube.com/shorts/M7lc1UVf-VE',
    'https://www.youtube-nocookie.com/embed/M7lc1UVf-VE',
  ])('reads %s', (v) => expect(youtubeId(v)).toBe('M7lc1UVf-VE'));
  it.each(['VIDEO_ID', 'https://youtube.com/@someone', 'nope nope'])('rejects %s', (v) =>
    expect(youtubeId(v)).toBeUndefined(),
  );
});
