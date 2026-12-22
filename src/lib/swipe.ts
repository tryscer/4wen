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
export const CHIP: Size = { w: 84, h: 38 };
const MARGIN = 8;
/** Once an answer counts, the direction holds unless the finger comes back this close to where it started. */
const UNLOCK_DISTANCE = 66;
/** The other axis must be this much bigger before a swipe changes direction. */
const SWITCH_RATIO = 1.4;

/**
 * The fan: an inner ring of three, an outer ring of four sitting in the gaps between
 * them, around the thumb. Every pair of words is at least 87 points apart, which is
 * enough that two chips can't overlap at any angle the fan turns to.
 */
const RINGS = [
  { radius: 88, slots: 3, step: 60 },
  { radius: 152, slots: 4, step: 60 },
];
export const FAN_SIZE = RINGS[0].slots + RINGS[1].slots;
const FAN_WIDTH = 2 * RINGS[1].radius + CHIP.w;
/** Within this of the fan's centre, letting go answers with no word. */
export const NO_WORD_RADIUS = 46;
/** A word is picked when the finger is this close to it, or closer than to any other. */
const MAGNET = 66;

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
 * Which way the swipe points. Once the answer counts it holds, so reaching sideways
 * for a word in the fan can't flip it. Before that it only changes when the new
 * direction clearly wins.
 */
export function directionOf(current: Verdict | undefined, dx: number, dy: number, locked: boolean): Verdict | undefined {
  'worklet';
  const distance = Math.hypot(dx, dy);
  if (current && locked && distance > UNLOCK_DISTANCE) return current;
  if (distance < SHOW_DISTANCE) return undefined;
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

/**
 * Where the card is while you swipe. Before a direction is picked it follows the
 * finger loosely. After that it shrinks hard and stops short, so by the time the
 * answer counts it's a small card that the fan can open around.
 */
export function cardPose(verdict: Verdict | undefined, dx: number, dy: number): Pose {
  'worklet';
  const rotate = Math.max(-1, Math.min(1, dx / 300)) * 9;
  if (!verdict) return { x: dx * 0.3, y: dy * 0.3, scale: 1, opacity: 1, rotate };
  const distance = Math.hypot(dx, dy) || 1;
  const travel = Math.min(distance, COMMIT_DISTANCE);
  const progress = travel / COMMIT_DISTANCE;
  // Sideways the fan has to open over the card's half of the screen, so the card gets out of the way more.
  const vertical = isVertical(verdict);
  const follow = vertical ? 0.25 : 0.1;
  return {
    x: (dx / distance) * travel * follow,
    y: (dy / distance) * travel * follow,
    scale: 1 - (vertical ? 0.68 : 0.76) * progress,
    opacity: 1 - 0.3 * progress,
    rotate,
  };
}

/** Slides the whole fan back on screen, keeping its shape. */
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

export function overlaps(a: Rect, b: Rect): boolean {
  'worklet';
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/** The fan for one way of turning it. `turn` is in degrees, 0 meaning straight ahead. */
function fanAt(verdict: Verdict, anchor: Point, count: number, turn: number, k: number): Rect[] {
  'worklet';
  const w = CHIP.w * k;
  const h = CHIP.h * k;
  const d = DIRECTIONS[verdict];
  const ahead = (Math.atan2(d.y, d.x) * 180) / Math.PI + turn;
  const rects: Rect[] = [];
  let index = 0;
  for (const ring of RINGS) {
    const n = Math.min(ring.slots, count - index);
    if (n <= 0) break;
    const slots = middleOut(n);
    for (let i = 0; i < n; i++) {
      const angle = ((ahead + (slots[i] - (n - 1) / 2) * ring.step) * Math.PI) / 180;
      rects.push({
        x: anchor.x + Math.cos(angle) * ring.radius * k - w / 2,
        y: anchor.y + Math.sin(angle) * ring.radius * k - h / 2,
        w,
        h,
      });
    }
    index += n;
  }
  return rects;
}

/** Rotations tried. The fan faces the way you swiped unless something is in the way. */
const TURNS = [0, 15, -15, 30, -30, 45, -45, 60, -60, 75, -75, 90, -90, 105, -105, 120, -120, 135, -135, 150, -150, 180];

export type Fan = { chips: Rect[]; centre: Point };

/** Where the card sits once the answer counts, which the fan has to stay clear of. */
export function committedCard(verdict: Verdict, start: Point, card: Size): Rect {
  'worklet';
  const d = DIRECTIONS[verdict];
  const pose = cardPose(verdict, d.x * COMMIT_DISTANCE, d.y * COMMIT_DISTANCE);
  const w = card.w * pose.scale;
  const h = card.h * pose.scale;
  return { x: start.x + pose.x - w / 2, y: start.y + pose.y - h / 2, w, h };
}

/**
 * Places the words in a fan: an inner ring of three, an outer ring of four in the
 * gaps between them. The newest word sits ahead on the inner ring and "+ new" ends
 * the outer ring. It opens around the thumb, facing the way you swiped, when it
 * fits. Otherwise it turns and slides as little as it can to stay on screen and
 * clear of the card. The words are picked by how the thumb moves (see pickChip),
 * so the fan doesn't have to sit exactly under it.
 */
export function layoutFan(verdict: Verdict, start: Point, anchor: Point, count: number, bounds: Size, card: Size): Fan {
  'worklet';
  const cardRect = committedCard(verdict, start, card);
  // At full size the fan is 382 points across; narrower phones get a slightly smaller one.
  const k = Math.min(1, (bounds.w - 2 * MARGIN) / FAN_WIDTH);
  let best: Fan = { chips: [], centre: anchor };
  let bestCost = Infinity;
  for (const turn of TURNS) {
    const raw = fanAt(verdict, anchor, count, turn, k);
    const chips = fit(raw, bounds);
    const moved = chips.length ? Math.hypot(chips[0].x - raw[0].x, chips[0].y - raw[0].y) : 0;
    let cost = Math.abs(turn) * 0.6 + moved;
    for (const r of chips) {
      cost += 50 * (Math.max(0, MARGIN - r.x) + Math.max(0, r.x + r.w - (bounds.w - MARGIN)));
      cost += 50 * (Math.max(0, MARGIN - r.y) + Math.max(0, r.y + r.h - (bounds.h - MARGIN)));
      if (overlaps(r, cardRect)) cost += 1000;
      for (const other of chips) if (other !== r && overlaps(r, other)) cost += 1000;
    }
    if (cost < bestCost) {
      bestCost = cost;
      const shift = chips.length ? { x: chips[0].x - raw[0].x, y: chips[0].y - raw[0].y } : { x: 0, y: 0 };
      best = { chips, centre: { x: anchor.x + shift.x, y: anchor.y + shift.y } };
    }
  }
  return best;
}

/**
 * Where the thumb is, as seen in the fan: the fan's centre plus however far the thumb
 * has moved since the answer counted. A dot is drawn there, so you can see it move.
 */
export function cursorIn(fan: Fan, anchor: Point, finger: Point): Point {
  'worklet';
  return { x: fan.centre.x + finger.x - anchor.x, y: fan.centre.y + finger.y - anchor.y };
}

/**
 * The word the thumb is heading for, or -1. Near the fan's centre there is none, so
 * letting go there answers without a word. Further out the nearest word wins, so the
 * thumb only has to head toward one, not land on it.
 */
export function pickChip(fan: Fan, cursor: Point): number {
  'worklet';
  const { chips, centre } = fan;
  if (Math.hypot(cursor.x - centre.x, cursor.y - centre.y) < NO_WORD_RADIUS) return -1;
  let best = -1;
  let bestDistance = Infinity;
  for (let i = 0; i < chips.length; i++) {
    const r = chips[i];
    const distance = Math.hypot(cursor.x - (r.x + r.w / 2), cursor.y - (r.y + r.h / 2));
    if (distance < bestDistance) {
      best = i;
      bestDistance = distance;
    }
  }
  return bestDistance <= MAGNET ? best : -1;
}

/** Big, but never so tall that the words above and below have no room. */
export function cardSize(stage: Size): Size {
  'worklet';
  // 72% of the width leaves room for the labels on either side.
  const w = Math.round(Math.min(320, stage.w * 0.72, stage.h * 0.5));
  return { w, h: Math.round(w * 1.3) };
}

