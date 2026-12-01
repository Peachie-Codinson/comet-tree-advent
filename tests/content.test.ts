import { describe, expect, it } from 'vitest';
import { parseDay, youtubeId } from '../src/schema';
import { ornamentFor, PATTERN_ID } from '../src/scene/ornamentShapes';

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

describe('ornaments', () => {
  const ok = { title: 'T', art: 'art/01.webp', artAlt: 'A' };
  it('takes an ornament shape and a pattern from the header', () => {
    expect(parseDay('f', { ...ok, ornament: 'Snowman', pattern: 'dots' }, '')).toMatchObject({ ornament: 'snowman', pattern: 'dots' });
    expect(() => parseDay('f', { ...ok, ornament: 'reindeer' }, '')).toThrow('"ornament" must be one of');
    expect(() => parseDay('f', { ...ok, pattern: 'plaid' }, '')).toThrow('"pattern" must be one of');
  });
  it('gives every day a shape, and a pattern alone makes a bauble', () => {
    expect(ornamentFor(1, {})).toEqual({ shape: 'bauble', pattern: PATTERN_ID.stripes });
    expect(ornamentFor(3, {})).toEqual({ shape: 'snowman', pattern: PATTERN_ID.plain });
    expect(ornamentFor(3, { pattern: 'swirl' })).toEqual({ shape: 'bauble', pattern: PATTERN_ID.swirl });
    expect(ornamentFor(1, { ornament: 'cane' })).toEqual({ shape: 'cane', pattern: PATTERN_ID.candy });
    for (let day = 1; day <= 24; day++) expect(ornamentFor(day, {}).shape).toBeTruthy();
  });
});
