import {
  cardPose, cardSize, chipAt, COMMIT_DISTANCE, LANE, directionOf, isCommitted, layoutCloud, middleOut, ORDER, overlaps, REACH, SHOW_DISTANCE,
  type Point, type Rect, type Size,
} from '../swipe';

const phones: Size[] = [{ w: 375, h: 560 }, { w: 393, h: 700 }, { w: 430, h: 780 }];
const centre = (r: Rect): Point => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
const inside = (r: Rect, s: Size) => r.x >= 0 && r.y >= 0 && r.x + r.w <= s.w && r.y + r.h <= s.h;

describe('direction', () => {
  it('has none until the finger has travelled a little', () => {
    expect(directionOf(undefined, 10, -(SHOW_DISTANCE - 15), false)).toBeUndefined();
  });

  it('follows the bigger movement', () => {
    expect(directionOf(undefined, 0, -60, false)).toBe('like');
    expect(directionOf(undefined, 0, 60, false)).toBe('dislike');
    expect(directionOf(undefined, 60, 10, false)).toBe('forWhen');
    expect(directionOf(undefined, -60, 10, false)).toBe('notNow');
  });

  it('does not flip on a diagonal, but does when the other way clearly wins', () => {
    expect(directionOf('like', 80, -70, false)).toBe('like');
    expect(directionOf('like', 160, -30, false)).toBe('forWhen');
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

  it('sits on screen, with the newest word further out than the commit distance', () => {
    for (const phone of phones) {
      const start = { x: phone.w / 2, y: phone.h / 2 };
      for (const verdict of ORDER) {
        const chips = layoutCloud(verdict, start, 5, phone);
        expect(chips.every((r) => inside(r, phone))).toBe(true);
        const first = centre(chips[0]);
        const distance = Math.hypot(first.x - start.x, first.y - start.y);
        expect(distance).toBeGreaterThan(COMMIT_DISTANCE);
        expect(distance).toBeLessThanOrEqual(REACH + 1);
      }
    }
  });

  it('never covers itself, even near an edge', () => {
    const chips = layoutCloud('forWhen', { x: 330, y: 80 }, 5, phones[0]);
    expect(chips.every((r) => inside(r, phones[0]))).toBe(true);
    for (let i = 0; i < chips.length; i++)
      for (let j = i + 1; j < chips.length; j++) expect(overlaps(chips[i], chips[j])).toBe(false);
  });

  it('leaves a lane sideways, so a straight swipe answers without a word', () => {
    for (const phone of phones) {
      const start = { x: phone.w / 2, y: phone.h / 2 };
      for (const verdict of ['forWhen', 'notNow'] as const) {
        const chips = layoutCloud(verdict, start, 5, phone);
        const sign = verdict === 'forWhen' ? 1 : -1;
        for (let dx = COMMIT_DISTANCE; dx < phone.w / 2; dx += 4) {
          expect(chipAt(chips, { x: start.x + sign * dx, y: start.y })).toBe(-1);
          expect(chipAt(chips, { x: start.x + sign * dx, y: start.y + LANE / 4 })).toBe(-1);
        }
        expect(chips[0].y + chips[0].h).toBeLessThan(start.y);
        expect(chips[1].y).toBeGreaterThan(start.y);
      }
    }
  });

  it('finds the chip under the finger, with a little slack', () => {
    const chips = layoutCloud('like', { x: 187, y: 280 }, 5, phones[0]);
    expect(chipAt(chips, centre(chips[2]))).toBe(2);
    expect(chipAt(chips, { x: chips[0].x - 4, y: chips[0].y })).toBe(0);
    expect(chipAt(chips, { x: 187, y: 280 })).toBe(-1);
  });
});

describe('the card', () => {
  it('stays clear of every word while the finger is on any of them', () => {
    for (const phone of phones) {
      const card = cardSize(phone);
      const start = { x: phone.w / 2, y: phone.h / 2 };
      for (const verdict of ORDER) {
        const chips = layoutCloud(verdict, start, 5, phone);
        for (const target of chips) {
          const finger = centre(target);
          const pose = cardPose(verdict, finger.x - start.x, finger.y - start.y);
          const w = card.w * pose.scale;
          const h = card.h * pose.scale;
          const rect = { x: start.x + pose.x - w / 2, y: start.y + pose.y - h / 2, w, h };
          for (const chip of chips) expect(overlaps(rect, chip)).toBe(false);
        }
      }
    }
  });

  it('follows the finger before a direction is picked, without shrinking', () => {
    expect(cardPose(undefined, 20, -10)).toMatchObject({ x: 6, y: -3, scale: 1, opacity: 1 });
  });
});
