import { describe, expect, it } from "vitest";
import { applyDischarge, mapHl7, medicationRequestToRow } from "./map";
import { parseHl7 } from "./parse";
import { normalizeRow } from "../rxnav";
import { SAMPLE_ADT_A01, SAMPLE_ADT_A03, SAMPLE_RDE_O11 } from "./samples";

describe("mapHl7", () => {
  it("maps ADT^A01 to a Patient and an in-progress Encounter", () => {
    const mapped = mapHl7(parseHl7(SAMPLE_ADT_A01).message!);
    expect(mapped.patient).toMatchObject({
      resourceType: "Patient",
      identifier: [{ value: "EDU-10001", type: "MR", assigner: "EDUDEMO" }],
      name: [{ family: "Sample", given: ["Alex", "Q"] }],
      birthDate: "1980-04-12",
      gender: "female",
    });
    expect(mapped.encounter).toMatchObject({
      resourceType: "Encounter",
      status: "in-progress",
      class: { code: "IMP", display: "inpatient" },
      period: { start: "2026-03-01T12:00:00" },
    });
    expect(mapped.encounter?.period?.end).toBeUndefined();
    expect(mapped.medicationRequest).toBeNull();
  });

  it("maps RDE^O11 to a MedicationRequest and leaves it for RxNorm", async () => {
    const mapped = mapHl7(parseHl7(SAMPLE_RDE_O11).message!);
    expect(mapped.medicationRequest).toMatchObject({
      resourceType: "MedicationRequest",
      status: "active",
      intent: "order",
      medicationCodeableConcept: {
        text: "lisinopril 10 MG Oral Tablet",
        coding: [
          {
            system: "http://www.nlm.nih.gov/research/umls/rxnorm",
            code: "314076",
            display: "lisinopril 10 MG Oral Tablet",
          },
        ],
      },
      dosageInstruction: [{ text: "Take 1 tablet | by mouth", route: { text: "Oral" } }],
    });
    const row = medicationRequestToRow(mapped.medicationRequest!, "EDU-ORD-1001");
    const normalization = await normalizeRow(row, {
      properties: () =>
        Promise.resolve({ properties: { rxcui: "314076", name: "lisinopril 10 MG Oral Tablet", tty: "SCD" } }),
      approximateTerm: () => Promise.reject(new Error("name lookup is not used when the code is present")),
      related: () => Promise.resolve({ relatedGroup: { conceptGroup: [] } }),
      vaClass: () =>
        Promise.resolve({
          rxclassDrugInfoList: {
            rxclassDrugInfo: { rxclassMinConceptItem: { classId: "CV800", className: "ACE INHIBITORS" } },
          },
        }),
    });
    expect(normalization).toMatchObject({
      status: "normalized",
      rxcui: "314076",
      match: "code",
      classes: [{ classId: "CV800", name: "ACE INHIBITORS" }],
    });
  });
});

describe("applyDischarge", () => {
  it.skip("sets Encounter.status to finished and period.end from PV1-45", () => {
    const mapped = mapHl7(parseHl7(SAMPLE_ADT_A03).message!);
    expect(mapped.encounter?.status).toBe("finished");
    expect(mapped.encounter?.period?.start).toBe("2026-03-01T12:00:00");
    expect(mapped.encounter?.period?.end).toBe("2026-03-02T15:00:00");
    expect(mapped.encounter?.class).toEqual({ code: "IMP", display: "inpatient" });
  });

  it.skip("sets status finished when PV1-45 is empty and does not invent period.end", () => {
    const result = applyDischarge(
      {
        resourceType: "Encounter",
        status: "in-progress",
        class: { code: "IMP", display: "inpatient" },
        period: { start: "2026-03-01T12:00:00" },
      },
      null,
    );
    expect(result.status).toBe("finished");
    expect(result.period).toEqual({ start: "2026-03-01T12:00:00" });
    expect(result.class).toEqual({ code: "IMP", display: "inpatient" });
  });
});
