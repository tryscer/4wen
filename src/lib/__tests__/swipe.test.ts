import {
  cardPose, cardSize, COMMIT_DISTANCE, committedCard, cursorIn, DIRECTIONS, directionOf, FAN_SIZE, isCommitted, layoutFan, middleOut,
  NO_WORD_RADIUS, ORDER, overlaps, pickChip, SHOW_DISTANCE, type Point, type Rect, type Size,
} from '../swipe';
import type { Verdict } from '../types';

const phones: Size[] = [{ w: 375, h: 560 }, { w: 393, h: 700 }, { w: 430, h: 780 }];
const centre = (r: Rect): Point => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
const inside = (r: Rect, s: Size) => r.x >= 0 && r.y >= 0 && r.x + r.w <= s.w && r.y + r.h <= s.h;
/** Starting points: the middle of the card, and a bit off it, as a thumb would. */
const starts = (s: Size): Point[] => [
  { x: s.w / 2, y: s.h / 2 },
  { x: s.w / 2 + 40, y: s.h / 2 + 50 },
  { x: s.w / 2 - 40, y: s.h / 2 - 40 },
];
const anchorFor = (verdict: Verdict, start: Point): Point => ({
  x: start.x + DIRECTIONS[verdict].x * COMMIT_DISTANCE,
  y: start.y + DIRECTIONS[verdict].y * COMMIT_DISTANCE,
});
const cases = () =>
  phones.flatMap((phone) =>
    starts(phone).flatMap((start) =>
      ORDER.map((verdict) => {
        const anchor = anchorFor(verdict, start);
        const fan = layoutFan(verdict, start, anchor, FAN_SIZE, phone, cardSize(phone));
        return { phone, start, verdict, anchor, fan, chips: fan.chips };
      }),
    ),
  );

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

  it('does not flip on a diagonal before the answer counts', () => {
    expect(directionOf('like', 80, -70, false)).toBe('like');
    expect(directionOf('like', 160, -30, false)).toBe('forWhen');
  });

  it('holds once the answer counts, even when the finger goes sideways into the fan', () => {
    expect(directionOf('forWhen', 60, -150, true)).toBe('forWhen');
    expect(directionOf('forWhen', 20, -20, true)).toBeUndefined();
  });

  it('counts as an answer only past the commit distance', () => {
    expect(isCommitted('like', 0, -(COMMIT_DISTANCE - 1))).toBe(false);
    expect(isCommitted('like', 0, -COMMIT_DISTANCE)).toBe(true);
    expect(isCommitted(undefined, 0, -200)).toBe(false);
  });
});

describe('the fan', () => {
  it('fills slots from the middle out', () => {
    expect(middleOut(3)).toEqual([1, 0, 2]);
    expect(middleOut(4)).toEqual([1, 0, 2, 3]);
  });

  it('holds six words and "+ new"', () => {
    expect(FAN_SIZE).toBe(7);
  });

  it('stays on screen and never covers itself or the card', () => {
    for (const { phone, start, verdict, chips } of cases()) {
      expect(chips).toHaveLength(FAN_SIZE);
      expect(chips.every((r) => inside(r, phone))).toBe(true);
      const card = committedCard(verdict, start, cardSize(phone));
      for (let i = 0; i < chips.length; i++) {
        expect(overlaps(chips[i], card)).toBe(false);
        for (let j = i + 1; j < chips.length; j++) expect(overlaps(chips[i], chips[j])).toBe(false);
      }
    }
  });

  it('opens right under the thumb, facing ahead, when swiping up on a roomy screen', () => {
    const phone = phones[2];
    const start = { x: phone.w / 2, y: phone.h / 2 };
    const anchor = anchorFor('like', start);
    const fan = layoutFan('like', start, anchor, FAN_SIZE, phone, cardSize(phone));
    expect(Math.hypot(fan.centre.x - anchor.x, fan.centre.y - anchor.y)).toBeLessThan(20);
    expect(centre(fan.chips[0]).y).toBeLessThan(fan.centre.y);
  });

  it('answers without a word if the thumb stops where the answer counted', () => {
    for (const { fan, anchor } of cases()) {
      expect(pickChip(fan, cursorIn(fan, anchor, anchor))).toBe(-1);
      const nudge = { x: anchor.x + NO_WORD_RADIUS - 4, y: anchor.y };
      expect(pickChip(fan, cursorIn(fan, anchor, nudge))).toBe(-1);
    }
  });

  it('picks each word when the thumb heads to it, without having to go all the way', () => {
    for (const { fan, anchor } of cases()) {
      fan.chips.forEach((r, i) => {
        const offset = { x: centre(r).x - fan.centre.x, y: centre(r).y - fan.centre.y };
        for (const share of [1, 0.8]) {
          const finger = { x: anchor.x + offset.x * share, y: anchor.y + offset.y * share };
          expect(pickChip(fan, cursorIn(fan, anchor, finger))).toBe(i);
        }
      });
    }
  });
});

describe('the card', () => {
  it('follows the finger before a direction is picked, without shrinking', () => {
    expect(cardPose(undefined, 20, -10)).toMatchObject({ x: 6, y: -3, scale: 1, opacity: 1 });
  });
});
