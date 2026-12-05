import { describe, expect, it } from "vitest";
import { displayDate, dosageDisplay } from "./display";

describe("displayDate", () => {
  it("keeps the calendar date from a FHIR date or dateTime", () => {
    expect(displayDate("2010-04-08T23:31:02+00:00")).toBe("2010-04-08");
    expect(displayDate("1980-04-12")).toBe("1980-04-12");
  });

  it("shows None when the date is missing and leaves other strings unchanged", () => {
    expect(displayDate(null)).toBe("None");
    expect(displayDate("not-a-date")).toBe("not-a-date");
  });
});

describe("dosageDisplay", () => {
  it("shows recorded dosage text while formatSig is unfinished", () => {
    expect(
      dosageDisplay(
        {
          text: "Take 1 tablet by mouth once daily",
          doseAndRate: [{ doseQuantity: { value: 1, unit: "tablet" } }],
        },
        ["Take 1 tablet by mouth once daily", "with food"],
      ),
    ).toEqual({
      text: "Take 1 tablet by mouth once daily; with food",
      pending: false,
    });
  });

  it("says there is no dosage text when the instruction is empty", () => {
    expect(dosageDisplay(undefined, [])).toEqual({ text: "No dosage text", pending: false });
    expect(dosageDisplay({}, ["  "])).toEqual({ text: "No dosage text", pending: false });
  });

  it("leaves an out-of-scope hourly timing as not formatted", () => {
    expect(
      dosageDisplay(
        { timing: { repeat: { frequency: 1, period: 4, periodUnit: "h" } } },
        [],
      ),
    ).toEqual({ text: "Not formatted yet", pending: true });
  });
});
