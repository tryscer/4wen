import type { Verdict } from './types';

export type Point = { x: number; y: number };
export type Rect = { x: number; y: number; w: number; h: number };
export type Size = { w: number; h: number };

/** Past this, letting go counts as an answer. */
export const COMMIT_DISTANCE = 70;
/** Past this, the swipe has a direction and its cloud shows. */
export const SHOW_DISTANCE = 20;
/** How far from where the finger started the cloud sits. */
export const REACH = 140;
export const CHIP: Size = { w: 96, h: 46 };
const GAP = 10;
const MARGIN = 12;
/** The other axis must be this much bigger before a swipe changes direction. */
const SWITCH_RATIO = 1.4;

export const DIRECTIONS: Record<Verdict, Point> = {
  like: { x: 0, y: -1 },
  dislike: { x: 0, y: 1 },
  forWhen: { x: 1, y: 0 },
  notNow: { x: -1, y: 0 },
};

export function dominant(dx: number, dy: number): Verdict {
  if (Math.abs(dy) >= Math.abs(dx)) return dy < 0 ? 'like' : 'dislike';
  return dx > 0 ? 'forWhen' : 'notNow';
}

const along = (verdict: Verdict, dx: number, dy: number) =>
  DIRECTIONS[verdict].x * dx + DIRECTIONS[verdict].y * dy;

/**
 * Which way the swipe points. It sticks while the finger is on a word, and otherwise
 * only changes when the new direction clearly wins, so reaching for a word at the
 * edge of the cloud doesn't flip it.
 */
export function directionOf(current: Verdict | undefined, dx: number, dy: number, onWord: boolean): Verdict | undefined {
  if (Math.hypot(dx, dy) < SHOW_DISTANCE) return onWord ? current : undefined;
  if (current && onWord) return current;
  const candidate = dominant(dx, dy);
  if (!current || candidate === current) return candidate;
  const kept = Math.max(0, along(current, dx, dy));
  return Math.abs(along(candidate, dx, dy)) > kept * SWITCH_RATIO ? candidate : current;
}

export function isCommitted(verdict: Verdict | undefined, dx: number, dy: number): verdict is Verdict {
  return !!verdict && along(verdict, dx, dy) >= COMMIT_DISTANCE;
}

/** Slot order that puts the first item in the middle, then alternates out: 0 → middle, 1 → before it, 2 → after it. */
export function middleOut(count: number): number[] {
  const centre = Math.floor((count - 1) / 2);
  const slots = [centre];
  for (let step = 1; slots.length < count; step++) {
    if (centre - step >= 0) slots.push(centre - step);
    if (centre + step < count) slots.push(centre + step);
  }
  return slots;
}

/**
 * Places the cloud's chips ahead of the finger. The newest word sits straight ahead,
 * the next ones beside it.
 * Up and down get rows of three; left and right get one column.
 */
export function layoutCloud(verdict: Verdict, start: Point, count: number, bounds: Size): Rect[] {
  const { w, h } = CHIP;
  const rects: Rect[] = [];
  if (verdict === 'like' || verdict === 'dislike') {
    const sign = verdict === 'like' ? -1 : 1;
    for (let i = 0; i < count; i++) {
      const row = Math.floor(i / 3);
      const inRow = Math.min(3, count - row * 3);
      const width = inRow * w + (inRow - 1) * GAP;
      const slot = middleOut(inRow)[i % 3];
      rects.push({
        x: start.x - width / 2 + slot * (w + GAP),
        y: start.y + sign * (REACH + row * (h + GAP)) - h / 2,
        w,
        h,
      });
    }
  } else {
    const sign = verdict === 'forWhen' ? 1 : -1;
    const height = count * h + (count - 1) * GAP;
    const slots = middleOut(count);
    for (let i = 0; i < count; i++) {
      rects.push({ x: start.x + sign * REACH - w / 2, y: start.y - height / 2 + slots[i] * (h + GAP), w, h });
    }
  }
  return fit(rects, bounds);
}

/** Slides the whole cloud back on screen, keeping its shape. */
function fit(rects: Rect[], bounds: Size): Rect[] {
  if (rects.length === 0) return rects;
  const left = Math.min(...rects.map((r) => r.x));
  const top = Math.min(...rects.map((r) => r.y));
  const right = Math.max(...rects.map((r) => r.x + r.w));
  const bottom = Math.max(...rects.map((r) => r.y + r.h));
  const shift = (low: number, high: number, size: number) =>
    low < MARGIN ? MARGIN - low : high > size - MARGIN ? Math.max(MARGIN - low, size - MARGIN - high) : 0;
  const sx = shift(left, right, bounds.w);
  const sy = shift(top, bottom, bounds.h);
  return rects.map((r) => ({ ...r, x: r.x + sx, y: r.y + sy }));
}

/** The chip under the finger, or -1. A little slack makes chips easier to hit. */
export function chipAt(rects: Rect[], p: Point, slack = 6): number {
  return rects.findIndex(
    (r) => p.x >= r.x - slack && p.x <= r.x + r.w + slack && p.y >= r.y - slack && p.y <= r.y + r.h + slack,
  );
}
