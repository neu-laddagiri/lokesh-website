import type { SheenState } from "./deck-objects";

/**
 * The light across a card's coating, from how the card sits: plain math, so
 * the deck and the case-page card share it. The band lies across the sun's
 * direction (the kit's sun is up and to the left); tilting the card toward
 * the sun slides the band over the print, and the pointer adds a soft glow.
 */

/** Toward the sun, on the table plane. */
const LIGHT_X = -0.64;
const LIGHT_Z = -0.77;

export type SheenPose = {
  yaw: number;
  tiltX: number;
  tiltZ: number;
  /** How much sheen shows, 0..1. */
  sheen: number;
  /** Pointer over the card, -1..1 across and down it. */
  aimX: number;
  aimZ: number;
};

export function sheenOf(c: SheenPose, hovered: boolean): SheenState {
  const cy = Math.cos(c.yaw);
  const sy = Math.sin(c.yaw);
  return {
    bandX: LIGHT_X * cy - LIGHT_Z * sy,
    bandZ: LIGHT_X * sy + LIGHT_Z * cy,
    offset: (-c.tiltZ * LIGHT_X + c.tiltX * LIGHT_Z) * 7 + 0.18,
    amount: c.sheen,
    hotX: c.aimX,
    hotZ: c.aimZ,
    hot: hovered ? c.sheen : 0,
  };
}
