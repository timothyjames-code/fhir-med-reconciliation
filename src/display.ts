import { formatSig } from "./format-sig";
import type { DosageDisplay, DosageInstruction } from "./types";

export function displayDate(value: string | null): string {
  if (!value) return "None";
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value);
  return match?.[1] ?? value;
}

function hasStructuredDosage(dosage: DosageInstruction | undefined): boolean {
  if (!dosage) return false;
  const dose = dosage.doseAndRate?.[0]?.doseQuantity;
  if (typeof dose?.value === "number") return true;
  if (dosage.route?.text?.trim()) return true;
  if (dosage.timing?.code?.text?.trim()) return true;
  const repeat = dosage.timing?.repeat;
  if (!repeat) return false;
  return (
    typeof repeat.frequency === "number" ||
    typeof repeat.period === "number" ||
    (typeof repeat.periodUnit === "string" && repeat.periodUnit.trim() !== "")
  );
}

export function dosageDisplay(
  dosage: DosageInstruction | undefined,
  dosageTexts: readonly string[],
): DosageDisplay {
  const recorded = dosageTexts.map((text) => text.trim()).filter((text) => text.length > 0);
  if (recorded.length > 0) return { text: recorded.join("; "), pending: false };

  const sig = formatSig(dosage).trim();
  if (sig) return { text: sig, pending: false };
  if (hasStructuredDosage(dosage)) return { text: "Not formatted yet", pending: true };
  return { text: "No dosage text", pending: false };
}
