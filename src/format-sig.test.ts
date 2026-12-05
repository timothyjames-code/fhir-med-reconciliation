import { describe, expect, it } from "vitest";
import { dosageDisplay } from "./display";
import { formatSig } from "./format-sig";
import type { DosageInstruction } from "./types";

const twiceDaily: DosageInstruction = {
  doseAndRate: [{ doseQuantity: { value: 1, unit: "tablet" } }],
  route: { text: "by mouth" },
  timing: { repeat: { frequency: 2, period: 1, periodUnit: "d" } },
};

describe("formatSig", () => {
  it.skip("returns trimmed dosage text and ignores structured fields", () => {
    expect(
      formatSig({
        ...twiceDaily,
        text: "  Take 1 tablet by mouth twice daily  ",
      }),
    ).toBe("Take 1 tablet by mouth twice daily");
  });

  it.skip("treats blank text as missing and keeps the dose", () => {
    expect(
      formatSig({
        text: "   ",
        doseAndRate: [{ doseQuantity: { value: 500, unit: "mg" } }],
      }),
    ).toBe("500 mg");
  });

  it.skip("builds a sig from dose, route, and twice daily", () => {
    expect(formatSig(twiceDaily)).toBe("1 tablet by mouth twice daily");
  });

  it.skip("uses timing code text instead of repeat", () => {
    expect(
      formatSig({
        doseAndRate: [{ doseQuantity: { value: 1, unit: "tablet" } }],
        timing: {
          code: { text: "every morning" },
          repeat: { frequency: 2, period: 1, periodUnit: "d" },
        },
      }),
    ).toBe("1 tablet every morning");
  });

  it.skip("builds the common sandbox shape with no unit", () => {
    expect(
      formatSig({
        doseAndRate: [{ doseQuantity: { value: 1 } }],
        timing: { repeat: { frequency: 1, period: 1, periodUnit: "d" } },
      }),
    ).toBe("1 once daily");
  });

  it.skip("says 3 times daily when frequency is an integer above 2", () => {
    expect(
      formatSig({
        doseAndRate: [{ doseQuantity: { value: 2, unit: "tablet" } }],
        timing: { repeat: { frequency: 3, period: 1, periodUnit: "d" } },
      }),
    ).toBe("2 tablet 3 times daily");
  });

  it.skip("does not invent a phrase for a non-integer frequency", () => {
    expect(
      formatSig({
        doseAndRate: [{ doseQuantity: { value: 1, unit: "tablet" } }],
        timing: { repeat: { frequency: 2.5, period: 1, periodUnit: "d" } },
      }),
    ).toBe("1 tablet");
  });

  it.skip("drops an hourly repeat when nothing else is present", () => {
    expect(
      formatSig({
        timing: { repeat: { frequency: 1, period: 4, periodUnit: "h" } },
      }),
    ).toBe("");
  });

  it.skip("returns an empty string when there is nothing to say", () => {
    expect(formatSig(undefined)).toBe("");
    expect(formatSig({})).toBe("");
  });

  it.skip("shows that sig in the dosage cell when the resource has no text", () => {
    expect(dosageDisplay(twiceDaily, [])).toEqual({
      text: "1 tablet by mouth twice daily",
      pending: false,
    });
  });
});
