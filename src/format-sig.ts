import type { DosageInstruction } from "./types";

/**
 * Unfinished on purpose. `dosageDisplay` calls this and, while it returns "",
 * falls back to the dosage text or a placeholder. See LEARNING.md.
 */
export function formatSig(dosage: DosageInstruction | undefined): string {
  // TODO(Tim): Turn `dosage` into a one-line sig and return it.
  //
  // Input: the first FHIR dosage instruction, or undefined if there isn't one.
  //   - text: a sig the source system already wrote
  //   - doseAndRate[0].doseQuantity: { value, unit } (unit is often missing)
  //   - route.text: for example "oral" or "by mouth". Do not translate codes.
  //   - timing.code.text: a frequency phrase, when the source wrote one
  //   - timing.repeat: { frequency, period, periodUnit }
  //
  // Output: one string, or "" when there is nothing to say.
  //   Do not return "Not formatted yet" or "No dosage text". The screen adds those.
  //
  // Hints:
  //   - If trimmed `text` is non-empty, return it and ignore every other field.
  //   - Otherwise join dose, route, and frequency with single spaces. Omit a missing part.
  //   - Dose is only the first doseAndRate entry. Print the value, then the unit
  //     when the unit is non-empty. Do not invent a unit. Sandbox rows often send
  //     value 1 and no unit, which should come out as "1 once daily" when the
  //     repeat is frequency 1, period 1, periodUnit "d".
  //   - Frequency: use trimmed timing.code.text when it is non-empty, and do not
  //     also append timing.repeat. Otherwise map only period 1 and periodUnit "d":
  //       frequency 1 -> "once daily"
  //       frequency 2 -> "twice daily"
  //       an integer frequency >= 3 -> "<n> times daily"
  //     Skip hourly, weekly, a period other than 1, and non-integer frequencies.
  //   - asNeededBoolean is not on this type. Leave it out.
  //   - The skipped tests in src/format-sig.test.ts are the spec.
  //     Remove `.skip`, run `npm test`, and stop when those tests pass.
  //
  // Delete the next line once `dosage` is read. It only keeps this stub type-checking.
  void dosage;
  return "";
}
