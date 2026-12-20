// A timer's countdown ring: how much is left, and how the ring animates. Pure.
//
// While the timer runs, the ring is one CSS animation from full to empty over
// the timer's duration, started with a negative delay for the time already
// gone. The browser keeps it smooth; the card only redraws when the minute
// number in the middle changes.

import type { HassEntity } from "./types";

/** "0:10:00", "1:02:03" or "1 day, 0:00:00" in seconds; undefined when unreadable. */
export function parseDuration(value: unknown): number | undefined {
  if (typeof value !== "string") return undefined;
  const match = /^(?:(\d+) days?, )?(\d+):(\d{2}):(\d{2})(?:\.\d+)?$/.exec(value.trim());
  if (!match) return undefined;
  const [, days, hours, minutes, seconds] = match;
  return Number(days ?? 0) * 86400 + Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds);
}

export interface TimerView {
  mode: "active" | "paused";
  durationS: number;
  /** Seconds left, between 0 and the duration. */
  remainingS: number;
}

/** The ring of a running or paused timer; undefined for an idle or unreadable one. */
export function timerView(stateObj: HassEntity | undefined, nowMs: number): TimerView | undefined {
  if (!stateObj) return undefined;
  const durationS = parseDuration(stateObj.attributes.duration);
  if (durationS === undefined || durationS <= 0) return undefined;
  let remainingS: number | undefined;
  if (stateObj.state === "active") {
    const finishes = Date.parse(String(stateObj.attributes.finishes_at));
    if (Number.isNaN(finishes)) return undefined;
    remainingS = (finishes - nowMs) / 1000;
  } else if (stateObj.state === "paused") {
    remainingS = parseDuration(stateObj.attributes.remaining);
  }
  if (remainingS === undefined) return undefined;
  const clamped = Math.min(durationS, Math.max(0, remainingS));
  return { mode: stateObj.state as TimerView["mode"], durationS, remainingS: clamped };
}

/** The whole minutes left, or "<1" in the last minute. */
export function minutesText(remainingS: number): string {
  const minutes = Math.floor(remainingS / 60);
  return minutes < 1 ? "<1" : String(minutes);
}

/** Milliseconds until the minute number changes, at least 1 s. */
export function msToNextMinute(remainingS: number): number {
  const ms = Math.round(remainingS * 1000) % 60000;
  return Math.max(1000, ms === 0 ? 60000 : ms + 50);
}

/** The part of the ring still drawn, from 1 (full) to 0 (empty). */
export const fractionLeft = (view: TimerView): number => view.remainingS / view.durationS;
