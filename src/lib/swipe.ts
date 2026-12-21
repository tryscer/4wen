// Pure geometry for the swipe. Every function is a worklet, so the gesture can run it
// on the UI thread, frame by frame, without waiting for JavaScript.
// The worklets build step turns these into constants, so define each helper before its first use.
import type { Verdict } from './types';

export type Point = { x: number; y: number };
export type Rect = { x: number; y: number; w: number; h: number };
export type Size = { w: number; h: number };
export type Pose = { x: number; y: number; scale: number; opacity: number; rotate: number };

/** The order verdicts are numbered in when they travel through shared values. */
export const ORDER: Verdict[] = ['like', 'dislike', 'forWhen', 'notNow'];

/** Past this, the swipe has a direction and its words open. */
export const SHOW_DISTANCE = 50;
/** Past this, letting go counts as an answer. */
export const COMMIT_DISTANCE = 110;
/** How far from where the finger started the words sit, before they're slid back on screen. */
export const REACH = 210;
/** Sideways, the free lane the finger can cross without landing on a word. */
export const LANE = 64;
/** Sideways, the screen edge is about this far from a finger in the middle. */
const SIDE_REACH = 140;
export const CHIP: Size = { w: 92, h: 50 };
const GAP = 12;
const MARGIN = 10;
/** The other axis must be this much bigger before a swipe changes direction. */
const SWITCH_RATIO = 1.4;

export const DIRECTIONS: Record<Verdict, Point> = {
  like: { x: 0, y: -1 },
  dislike: { x: 0, y: 1 },
  forWhen: { x: 1, y: 0 },
  notNow: { x: -1, y: 0 },
};

export const isVertical = (verdict: Verdict) => {
  'worklet';
  return verdict === 'like' || verdict === 'dislike';
};

export function dominant(dx: number, dy: number): Verdict {
  'worklet';
  if (Math.abs(dy) >= Math.abs(dx)) return dy < 0 ? 'like' : 'dislike';
  return dx > 0 ? 'forWhen' : 'notNow';
}

export function along(verdict: Verdict, dx: number, dy: number): number {
  'worklet';
  const d = DIRECTIONS[verdict];
  return d.x * dx + d.y * dy;
}

/**
 * Which way the swipe points. It sticks while the finger is on a word, and otherwise
 * only changes when the new direction clearly wins, so reaching for a word at the
 * edge of the cloud doesn't flip it.
 */
export function directionOf(current: Verdict | undefined, dx: number, dy: number, onWord: boolean): Verdict | undefined {
  'worklet';
  if (current && onWord) return current;
  if (Math.hypot(dx, dy) < SHOW_DISTANCE) return undefined;
  const candidate = dominant(dx, dy);
  if (!current || candidate === current) return candidate;
  const kept = Math.max(0, along(current, dx, dy));
  return Math.abs(along(candidate, dx, dy)) > kept * SWITCH_RATIO ? candidate : current;
}

export function isCommitted(verdict: Verdict | undefined, dx: number, dy: number): boolean {
  'worklet';
  return !!verdict && along(verdict, dx, dy) >= COMMIT_DISTANCE;
}

/** Slot order that fills from the middle out: 0 → middle, 1 → before it, 2 → after it. */
export function middleOut(count: number): number[] {
  'worklet';
  const centre = Math.floor((count - 1) / 2);
  const slots = [centre];
  for (let step = 1; slots.length < count; step++) {
    if (centre - step >= 0) slots.push(centre - step);
    if (centre + step < count) slots.push(centre + step);
  }
  return slots;
}

/** Slides the whole cloud back on screen, keeping its shape. */
function fit(rects: Rect[], bounds: Size): Rect[] {
  'worklet';
  if (rects.length === 0) return rects;
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const r of rects) {
    left = Math.min(left, r.x);
    top = Math.min(top, r.y);
    right = Math.max(right, r.x + r.w);
    bottom = Math.max(bottom, r.y + r.h);
  }
  const shift = (low: number, high: number, size: number) =>
    low < MARGIN ? MARGIN - low : high > size - MARGIN ? Math.max(MARGIN - low, size - MARGIN - high) : 0;
  const sx = shift(left, right, bounds.w);
  const sy = shift(top, bottom, bounds.h);
  return rects.map((r) => ({ x: r.x + sx, y: r.y + sy, w: r.w, h: r.h }));
}

/**
 * Places the words ahead of the finger. The newest sits straight ahead, the next ones
 * beside it. Up and down get rows of three; left and right get one column.
 */
export function layoutCloud(verdict: Verdict, start: Point, count: number, bounds: Size): Rect[] {
  'worklet';
  const { w, h } = CHIP;
  const rects: Rect[] = [];
  if (isVertical(verdict)) {
    const sign = verdict === 'like' ? -1 : 1;
    for (let i = 0; i < count; i++) {
      const row = Math.floor(i / 3);
      const inRow = Math.min(3, count - row * 3);
      const width = inRow * w + (inRow - 1) * GAP;
      const slot = middleOut(inRow)[i % 3];
      rects.push({ x: start.x - width / 2 + slot * (w + GAP), y: start.y + sign * (REACH + row * (h + GAP)) - h / 2, w, h });
    }
  } else {
    // Sideways there's no room to put words beyond the commit distance, so they sit
    // above and below a free lane at finger height: straight across answers with no
    // word, curving up or down picks one. The newest word sits just above the lane.
    const sign = verdict === 'forWhen' ? 1 : -1;
    for (let i = 0; i < count; i++) {
      const step = Math.floor(i / 2);
      const above = i % 2 === 0;
      const offset = LANE / 2 + h / 2 + step * (h + GAP);
      rects.push({ x: start.x + sign * REACH - w / 2, y: start.y + (above ? -offset : offset) - h / 2, w, h });
    }
  }
  return fit(rects, bounds);
}

/** The chip under the finger, or -1. A little slack makes chips easier to hit. */
export function chipAt(rects: Rect[], p: Point, slack = 8): number {
  'worklet';
  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    if (p.x >= r.x - slack && p.x <= r.x + r.w + slack && p.y >= r.y - slack && p.y <= r.y + r.h + slack) return i;
  }
  return -1;
}

/**
 * Where the card is while you swipe. It follows the finger only part of the way and
 * shrinks as it goes, so it ends up short of the words instead of on top of them.
 * Left and right have less room, so there the card stays closer to the middle.
 */
export function cardPose(verdict: Verdict | undefined, dx: number, dy: number): Pose {
  'worklet';
  const rotate = Math.max(-1, Math.min(1, dx / 300)) * 9;
  if (!verdict) return { x: dx * 0.3, y: dy * 0.3, scale: 1, opacity: 1, rotate };
  const vertical = isVertical(verdict);
  // Sideways there is only about 140 points to the edge, so the card shrinks over that.
  const progress = Math.max(0, Math.min(1, along(verdict, dx, dy) / (vertical ? REACH : SIDE_REACH)));
  return {
    x: dx * (vertical ? 0.3 : 0.1),
    y: dy * (vertical ? 0.3 : 0.15),
    scale: 1 - (vertical ? 0.55 : 0.72) * progress,
    opacity: 1 - 0.4 * progress,
    rotate,
  };
}

/** Big, but never so tall that the words above and below have no room. */
export function cardSize(stage: Size): Size {
  'worklet';
  // 72% of the width leaves room for the labels on either side.
  const w = Math.round(Math.min(320, stage.w * 0.72, stage.h * 0.5));
  return { w, h: Math.round(w * 1.3) };
}

export function overlaps(a: Rect, b: Rect): boolean {
  'worklet';
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}
