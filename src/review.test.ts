import { describe, expect, it } from "vitest";
import { countsAsActive } from "./active-status";
import { classDuplicateGroups } from "./class-duplicates";
import { buildReview } from "./review";
import type { Normalization, ReviewedRow } from "./rxnav";
import type { MedicationRow } from "./types";

describe("countsAsActive", () => {
  it("includes active and on-hold, and ignores other statuses", () => {
    expect(countsAsActive("active")).toBe(true);
    expect(countsAsActive(" on-hold ")).toBe(true);
    expect(countsAsActive("On-Hold")).toBe(true);
    for (const status of [
      "stopped",
      "completed",
      "cancelled",
      "entered-in-error",
      "draft",
      "intended",
      "not-taken",
      "unknown",
      "",
      null,
    ]) {
      expect(countsAsActive(status)).toBe(false);
    }
  });
});

describe("classDuplicateGroups", () => {
  const lisinopril = {
    id: "row-1",
    name: "Lisinopril 10 MG Oral Tablet",
    rxcui: "314076",
    classes: [{ classId: "CV800", name: "ACE INHIBITORS" }],
  };
  const enalapril = {
    id: "row-2",
    name: "Enalapril 5 MG Oral Tablet",
    rxcui: "858646",
    classes: [{ classId: "CV800", name: "ACE INHIBITORS" }],
  };

  it("groups two medications that share a VA class", () => {
    expect(classDuplicateGroups([enalapril, lisinopril])).toEqual([
      {
        classId: "CV800",
        className: "ACE INHIBITORS",
        medications: [
          { id: "row-2", name: "Enalapril 5 MG Oral Tablet", rxcui: "858646" },
          { id: "row-1", name: "Lisinopril 10 MG Oral Tablet", rxcui: "314076" },
        ],
      },
    ]);
  });

  it("does not flag one medication, or two medications in different classes", () => {
    expect(classDuplicateGroups([lisinopril])).toEqual([]);
    expect(
      classDuplicateGroups([
        lisinopril,
        { ...enalapril, classes: [{ classId: "CV200", name: "CALCIUM CHANNEL BLOCKERS" }] },
      ]),
    ).toEqual([]);
  });

  it("flags only the class that is actually shared", () => {
    expect(
      classDuplicateGroups([
        {
          ...lisinopril,
          classes: [
            { classId: "CV800", name: "ACE INHIBITORS" },
            { classId: "CV400", name: "ANTIHYPERTENSIVE COMBINATIONS" },
          ],
        },
        enalapril,
      ]),
    ).toEqual([
      {
        classId: "CV800",
        className: "ACE INHIBITORS",
        medications: [
          { id: "row-2", name: "Enalapril 5 MG Oral Tablet", rxcui: "858646" },
          { id: "row-1", name: "Lisinopril 10 MG Oral Tablet", rxcui: "314076" },
        ],
      },
    ]);
  });
});

function reviewed(partial: Partial<MedicationRow> & { normalization: Normalization }): ReviewedRow {
  return {
    id: "MedicationRequest/1",
    source: "MedicationRequest",
    name: "Lisinopril 10 MG Oral Tablet",
    rxNormCode: "314076",
    status: "active",
    authoredOn: null,
    dosageTexts: [],
    dosage: undefined,
    ...partial,
  };
}

const normalizedAce: Normalization = {
  status: "normalized",
  rxcui: "314076",
  rxNormName: "lisinopril 10 MG Oral Tablet",
  tty: "SCD",
  match: "code",
  ingredients: [{ rxcui: "29046", name: "lisinopril", tty: "IN" }],
  classes: [{ classId: "CV800", name: "ACE INHIBITORS" }],
  reason: null,
};

describe("buildReview", () => {
  it("flags on-hold medications in the same class and skips stopped or not-normalized rows", () => {
    const review = buildReview([
      reviewed({ id: "a", status: "on-hold", normalization: normalizedAce }),
      reviewed({
        id: "b",
        name: "Enalapril 5 MG Oral Tablet",
        status: "stopped",
        normalization: { ...normalizedAce, rxcui: "858646" },
      }),
      reviewed({
        id: "c",
        name: "Enalapril 10 MG Oral Tablet",
        status: "on-hold",
        normalization: { ...normalizedAce, rxcui: "858648" },
      }),
      reviewed({
        id: "d",
        name: "Mystery drug",
        status: "active",
        normalization: {
          status: "not-normalized",
          rxcui: null,
          rxNormName: null,
          tty: null,
          match: null,
          ingredients: [],
          classes: [],
          reason: "The RxNav request failed.",
        },
      }),
    ]);
    expect(review.notNormalized).toBe(1);
    expect(review.activeCount).toBe(2);
    expect(review.classGroups.map((group) => group.medications.map((med) => med.id))).toEqual([["c", "a"]]);
  });
});
