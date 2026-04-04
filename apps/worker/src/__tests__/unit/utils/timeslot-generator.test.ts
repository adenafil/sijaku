import { beforeEach, describe, expect, test } from "bun:test";
import {
  initializeTimeSlots,
  TIME_SLOTS_PAGI,
  TIME_SLOTS_SORE,
} from "../../../utils/timeslot-generator.js";
import { isStartingDuringPrayerTime, timeToMinutes } from "../../../utils/time.js";

describe("timeslot-generator", () => {
  beforeEach(() => {
    initializeTimeSlots();
  });

  test("does not generate slot starts inside break windows", () => {
    const allSlots = [...TIME_SLOTS_PAGI, ...TIME_SLOTS_SORE];

    for (const slot of allSlots) {
      expect(isStartingDuringPrayerTime(slot.startTime, slot.day)).toBe(false);
    }
  });

  test("generates expected boundary starts after break windows", () => {
    const mondayPagiStarts = TIME_SLOTS_PAGI
      .filter((slot) => slot.day === "Monday")
      .map((slot) => slot.startTime);
    const mondaySoreStarts = TIME_SLOTS_SORE
      .filter((slot) => slot.day === "Monday")
      .map((slot) => slot.startTime);

    expect(mondayPagiStarts).not.toContain("11:40");
    expect(mondayPagiStarts).toContain("12:30");
    expect(mondayPagiStarts).toContain("15:30");
    expect(mondaySoreStarts).not.toContain("18:00");
    expect(mondaySoreStarts).toContain("18:30");
  });

  test("does not produce overlapping evening slots", () => {
    const mondaySore = TIME_SLOTS_SORE
      .filter((slot) => slot.day === "Monday")
      .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));

    for (let i = 0; i < mondaySore.length - 1; i++) {
      const current = mondaySore[i]!;
      const next = mondaySore[i + 1]!;
      const currentEnd = timeToMinutes(current.endTime);
      const nextStart = timeToMinutes(next.startTime);

      expect(currentEnd).toBeLessThanOrEqual(nextStart);
    }
  });
});
