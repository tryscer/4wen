import { chipAt, middleOut, COMMIT_DISTANCE, directionOf, isCommitted, layoutCloud, REACH, type Rect } from '../swipe';

const phone = { w: 375, h: 600 };
const middle = { x: 187, y: 300 };
const inside = (r: Rect) => r.x >= 0 && r.y >= 0 && r.x + r.w <= phone.w && r.y + r.h <= phone.h;
const centre = (r: Rect) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

describe('direction', () => {
  it('has none for a small wobble', () => {
    expect(directionOf(undefined, 5, -8, false)).toBeUndefined();
  });

  it('follows the bigger movement', () => {
    expect(directionOf(undefined, 0, -40, false)).toBe('like');
    expect(directionOf(undefined, 0, 40, false)).toBe('dislike');
    expect(directionOf(undefined, 40, 10, false)).toBe('forWhen');
    expect(directionOf(undefined, -40, 10, false)).toBe('notNow');
  });

  it('does not flip on a diagonal, but does when the other way clearly wins', () => {
    expect(directionOf('like', 60, -50, false)).toBe('like');
    expect(directionOf('like', 120, -20, false)).toBe('forWhen');
  });

  it('holds while the finger is on a word', () => {
    expect(directionOf('notNow', -130, 140, true)).toBe('notNow');
  });

  it('counts as an answer only past the commit distance', () => {
    expect(isCommitted('like', 0, -(COMMIT_DISTANCE - 1))).toBe(false);
    expect(isCommitted('like', 0, -COMMIT_DISTANCE)).toBe(true);
    expect(isCommitted('like', 0, COMMIT_DISTANCE)).toBe(false);
    expect(isCommitted(undefined, 0, -200)).toBe(false);
  });
});

describe('the word cloud', () => {
  it('fills slots from the middle out', () => {
    expect(middleOut(3)).toEqual([1, 0, 2]);
    expect(middleOut(5)).toEqual([2, 1, 3, 0, 4]);
    expect(middleOut(2)).toEqual([0, 1]);
  });

  it('sits ahead of the finger, beyond the commit distance, on screen', () => {
    for (const verdict of ['like', 'dislike', 'forWhen', 'notNow'] as const) {
      const chips = layoutCloud(verdict, middle, 5, phone);
      expect(chips).toHaveLength(5);
      expect(chips.every(inside)).toBe(true);
      const first = centre(chips[0]);
      const distance = Math.hypot(first.x - middle.x, first.y - middle.y);
      expect(distance).toBeGreaterThan(COMMIT_DISTANCE);
      expect(distance).toBeLessThanOrEqual(REACH + 1);
    }
  });

  it('keeps the newest word nearest the finger when swiping up', () => {
    const chips = layoutCloud('like', middle, 5, phone);
    expect(chips[0].y).toBeGreaterThan(chips[3].y);
  });

  it('slides back on screen near an edge without overlapping itself', () => {
    const chips = layoutCloud('forWhen', { x: 330, y: 80 }, 5, phone);
    expect(chips.every(inside)).toBe(true);
    const byTop = [...chips].sort((a, b) => a.y - b.y);
    for (let i = 1; i < byTop.length; i++) expect(byTop[i].y).toBeGreaterThanOrEqual(byTop[i - 1].y + byTop[i - 1].h);
  });

  it('finds the chip under the finger, with a little slack', () => {
    const chips = layoutCloud('like', middle, 5, phone);
    expect(chipAt(chips, centre(chips[2]))).toBe(2);
    expect(chipAt(chips, { x: chips[0].x - 4, y: chips[0].y })).toBe(0);
    expect(chipAt(chips, middle)).toBe(-1);
  });
});
