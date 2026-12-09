import { describe, expect, it } from 'vitest';
import { parseOnlinePlayers } from './presence';

describe('parseOnlinePlayers', () => {
  it('lists only online players, oldest first, skipping bad entries', () => {
    const raw = {
      b: { online: true, lastSeen: 20, name: 'Bek' },
      a: { online: true, lastSeen: 10, name: ' Ali ' },
      gone: { online: false, lastSeen: 5, name: 'Old' },
      noname: { online: true, lastSeen: 30 },
      junk: 'x',
    };
    expect(parseOnlinePlayers(raw)).toEqual([
      { uid: 'a', name: 'Ali', lastSeen: 10 },
      { uid: 'b', name: 'Bek', lastSeen: 20 },
      { uid: 'noname', name: 'Player', lastSeen: 30 },
    ]);
  });
  it('is empty for null or non-objects', () => {
    expect(parseOnlinePlayers(null)).toEqual([]);
    expect(parseOnlinePlayers([1, 2])).toEqual([]);
  });
});
