import { describe, expect, it } from "vitest";
import { fractionLeft, minutesText, msToNextMinute, parseDuration, timerView } from "../src/timer";
import { entity } from "./fixtures";

const NOW = Date.parse("2026-12-20T12:00:00Z");

describe("parseDuration", () => {
  it.each([
    ["0:10:00", 600],
    ["1:02:03", 3723],
    ["0:00:05.5", 5],
    ["1 day, 0:00:01", 86401],
    ["2 days, 1:00:00", 176400],
  ])("%s is %i s", (text, seconds) => {
    expect(parseDuration(text)).toBe(seconds);
  });

  it.each([[undefined], [600], ["ten minutes"], [""]])("%o is unreadable", (value) => {
    expect(parseDuration(value)).toBeUndefined();
  });
});

describe("timerView", () => {
  it("running: what is left from finishes_at", () => {
    const timer = entity("timer.t", "active", {
      duration: "0:10:00",
      finishes_at: "2026-12-20T12:02:00Z",
    });
    const view = timerView(timer, NOW);
    expect(view).toEqual({ mode: "active", durationS: 600, remainingS: 120 });
    expect(view && fractionLeft(view)).toBeCloseTo(0.2);
  });

  it("running with a wrong clock: stays between 0 and the duration", () => {
    const late = entity("timer.t", "active", {
      duration: "0:10:00",
      finishes_at: "2026-12-20T11:00:00Z",
    });
    expect(timerView(late, NOW)?.remainingS).toBe(0);
    const early = entity("timer.t", "active", {
      duration: "0:10:00",
      finishes_at: "2026-12-20T13:00:00Z",
    });
    expect(timerView(early, NOW)?.remainingS).toBe(600);
  });

  it("paused: what is left from remaining", () => {
    const timer = entity("timer.t", "paused", { duration: "0:10:00", remaining: "0:07:00" });
    expect(timerView(timer, NOW)).toEqual({ mode: "paused", durationS: 600, remainingS: 420 });
  });

  it.each([
    ["idle", { duration: "0:10:00" }],
    ["active", { duration: "0:10:00" }],
    ["active", { duration: "0:10:00", finishes_at: "soon" }],
    ["paused", { duration: "0:10:00" }],
    ["active", { duration: "0:00:00", finishes_at: "2026-12-20T12:02:00Z" }],
    ["active", { finishes_at: "2026-12-20T12:02:00Z" }],
  ])("no ring for %s with %o", (state, attributes) => {
    expect(timerView(entity("timer.t", state, attributes), NOW)).toBeUndefined();
  });

  it("no ring without entity", () => {
    expect(timerView(undefined, NOW)).toBeUndefined();
  });
});

describe("minutes", () => {
  it.each([
    [600, "10"],
    [599, "9"],
    [60, "1"],
    [59.9, "<1"],
    [0, "<1"],
  ])("%f s left shows %s", (seconds, text) => {
    expect(minutesText(seconds)).toBe(text);
  });

  it("the next change comes when the minute number changes", () => {
    expect(msToNextMinute(125)).toBe(5050);
    expect(msToNextMinute(120)).toBe(60000);
    expect(msToNextMinute(60.2)).toBe(1000);
  });
});
