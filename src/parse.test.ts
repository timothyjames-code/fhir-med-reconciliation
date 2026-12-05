import { describe, expect, it } from "vitest";
import { parseMedication, parsePatient } from "./parse";

describe("parsePatient", () => {
  it("uses the official name, birth date, and administrative gender", () => {
    expect(
      parsePatient({
        resourceType: "Patient",
        id: "example-patient",
        gender: "female",
        birthDate: "1980-04-12",
        name: [
          { use: "usual", given: ["Alex"], family: "Nickname" },
          { use: "official", given: ["Alex", "Q"], family: "Sample" },
        ],
      }),
    ).toEqual({
      id: "example-patient",
      name: "Alex Q Sample",
      birthDate: "1980-04-12",
      gender: "female",
    });
  });

  it("falls back to the first name text when there is no official name", () => {
    expect(
      parsePatient({
        resourceType: "Patient",
        name: [{ text: "Pat Example" }],
      }),
    ).toMatchObject({ name: "Pat Example", id: null, birthDate: null, gender: null });
  });

  it("says when the Patient has no name", () => {
    expect(parsePatient({ resourceType: "Patient" })).toMatchObject({
      name: "No name on the Patient resource",
    });
  });

  it("returns null for a non-Patient resource", () => {
    expect(parsePatient({ resourceType: "MedicationRequest" })).toBeNull();
    expect(parsePatient(null)).toBeNull();
  });
});

describe("parseMedication", () => {
  it("reads a MedicationRequest code, status, date, and dosage text", () => {
    expect(
      parseMedication(
        {
          resourceType: "MedicationRequest",
          id: "req-1",
          status: "active",
          authoredOn: "2024-01-15T13:00:00Z",
          medicationCodeableConcept: {
            text: "Lisinopril 10 MG Oral Tablet",
            coding: [
              { system: "http://snomed.info/sct", code: "123", display: "SNOMED name" },
              {
                system: "http://www.nlm.nih.gov/research/umls/rxnorm",
                code: "314076",
                display: "lisinopril 10 MG Oral Tablet",
              },
            ],
          },
          dosageInstruction: [{ text: "Take 1 tablet by mouth once daily" }],
        },
        0,
      ),
    ).toMatchObject({
      id: "MedicationRequest/req-1",
      source: "MedicationRequest",
      name: "Lisinopril 10 MG Oral Tablet",
      rxNormCode: "314076",
      status: "active",
      authoredOn: "2024-01-15T13:00:00Z",
      dosageTexts: ["Take 1 tablet by mouth once daily"],
    });
  });

  it("accepts the RxNorm OID and does not treat another system as RxNorm", () => {
    expect(
      parseMedication(
        {
          resourceType: "MedicationRequest",
          medicationCodeableConcept: {
            coding: [{ system: "urn:oid:2.16.840.1.113883.6.88", code: "197361", display: "amoxicillin" }],
          },
        },
        0,
      ),
    ).toMatchObject({ name: "amoxicillin", rxNormCode: "197361" });

    expect(
      parseMedication(
        {
          resourceType: "MedicationRequest",
          medicationCodeableConcept: {
            coding: [{ system: "http://snomed.info/sct", code: "123", display: "A drug" }],
          },
        },
        4,
      ),
    ).toMatchObject({ name: "A drug", rxNormCode: null, id: "MedicationRequest#4" });
  });

  it("reads a contained Medication and a reference display", () => {
    expect(
      parseMedication(
        {
          resourceType: "MedicationRequest",
          id: "contained",
          medicationReference: { reference: "#med-1" },
          contained: [
            {
              resourceType: "Medication",
              id: "med-1",
              code: {
                text: "Acetaminophen 325 MG Oral Tablet",
                coding: [
                  {
                    system: "http://www.nlm.nih.gov/research/umls/rxnorm",
                    code: "313782",
                  },
                ],
              },
            },
          ],
        },
        0,
      ),
    ).toMatchObject({
      name: "Acetaminophen 325 MG Oral Tablet",
      rxNormCode: "313782",
    });

    expect(
      parseMedication(
        {
          resourceType: "MedicationRequest",
          medicationReference: { reference: "Medication/999", display: "Acetaminophen 325 MG" },
        },
        0,
      ),
    ).toMatchObject({
      name: "Acetaminophen 325 MG",
      rxNormCode: null,
      unresolvedMedicationId: "999",
    });
  });

  it("keeps a reference id when that is the only name, and names nothing when there is no name", () => {
    expect(
      parseMedication(
        { resourceType: "MedicationRequest", medicationReference: { reference: "Medication/999" } },
        0,
      ),
    ).toMatchObject({ name: "Medication/999", unresolvedMedicationId: "999" });
    expect(parseMedication({ resourceType: "MedicationRequest" }, 0)).toMatchObject({
      name: "No medication on this resource",
      rxNormCode: null,
      status: null,
      authoredOn: null,
    });
  });

  it("prefers MedicationStatement effectiveDateTime, then period start, then dateAsserted", () => {
    expect(
      parseMedication(
        {
          resourceType: "MedicationStatement",
          id: "stmt",
          status: "completed",
          effectiveDateTime: "2023-05-01",
          dateAsserted: "2023-06-01",
        },
        0,
      ),
    ).toMatchObject({
      source: "MedicationStatement",
      authoredOn: "2023-05-01",
      status: "completed",
    });

    expect(
      parseMedication(
        {
          resourceType: "MedicationStatement",
          effectivePeriod: { start: "2022-01-01" },
          dateAsserted: "2022-02-01",
        },
        0,
      ),
    ).toMatchObject({ authoredOn: "2022-01-01" });

    expect(
      parseMedication({ resourceType: "MedicationStatement", dateAsserted: "2021-08-09" }, 0),
    ).toMatchObject({ authoredOn: "2021-08-09" });
  });

  it("keeps structured dose and timing when the instruction has no text", () => {
    const row = parseMedication(
      {
        resourceType: "MedicationRequest",
        id: "dose",
        medicationCodeableConcept: { text: "Amoxicillin 250 MG Oral Capsule" },
        dosageInstruction: [
          {
            timing: { repeat: { frequency: 2, period: 1, periodUnit: "d" } },
            doseAndRate: [{ doseQuantity: { value: 1 } }],
          },
        ],
      },
      0,
    );
    expect(row?.dosageTexts).toEqual([]);
    expect(row?.dosage?.doseAndRate?.[0]?.doseQuantity).toEqual({ value: 1 });
    expect(row?.dosage?.timing?.repeat).toEqual({ frequency: 2, period: 1, periodUnit: "d" });
  });

  it("keeps the first structured dosage and every dosage text", () => {
    const row = parseMedication(
      {
        resourceType: "MedicationRequest",
        dosageInstruction: [
          {
            doseAndRate: [{ doseQuantity: { value: 1 } }],
            timing: { repeat: { frequency: 1, period: 1, periodUnit: "d" } },
          },
          { text: "Take with food" },
        ],
      },
      0,
    );
    expect(row?.dosageTexts).toEqual(["Take with food"]);
    expect(row?.dosage?.doseAndRate?.[0]?.doseQuantity?.value).toBe(1);
    expect(row?.dosage?.timing?.repeat?.periodUnit).toBe("d");
  });

  it("ignores other resource types", () => {
    expect(parseMedication({ resourceType: "OperationOutcome" }, 0)).toBeNull();
  });
});
