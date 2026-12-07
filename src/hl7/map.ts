import { hl7Timestamp } from "./encoding";
import { componentValue, field, segment, type Hl7Message } from "./parse";
import { messageCode } from "./validate";
import type { MedicationRow } from "../types";

const RXNORM_SYSTEM = "http://www.nlm.nih.gov/research/umls/rxnorm";

export interface FhirPatientShape {
  resourceType: "Patient";
  identifier: { value: string; type?: string; assigner?: string }[];
  name: { family?: string; given?: string[] }[];
  birthDate?: string;
  gender?: "male" | "female" | "other" | "unknown";
}

export interface EncounterDraft {
  resourceType: "Encounter";
  status: string;
  class?: { code: string; display?: string };
  period?: { start?: string; end?: string };
}

export interface FhirMedicationRequestShape {
  resourceType: "MedicationRequest";
  status: "active" | "unknown";
  intent: "order";
  medicationCodeableConcept: {
    text?: string;
    coding?: { system?: string; code?: string; display?: string }[];
  };
  dosageInstruction?: { text?: string; route?: { text?: string } }[];
}

export interface MappedFhir {
  patient: FhirPatientShape | null;
  encounter: EncounterDraft | null;
  medicationRequest: FhirMedicationRequestShape | null;
}

const GENDER: Record<string, NonNullable<FhirPatientShape["gender"]>> = {
  M: "male",
  F: "female",
  O: "other",
  A: "other",
  U: "unknown",
};

const PATIENT_CLASS: Record<string, { code: string; display: string }> = {
  I: { code: "IMP", display: "inpatient" },
  O: { code: "AMB", display: "ambulatory" },
  E: { code: "EMER", display: "emergency" },
};

function value(message: Hl7Message, segmentName: string, fieldIndex: number, component = 1, repetition = 1): string {
  return componentValue(field(segment(message, segmentName), fieldIndex), component, repetition, message.encoding);
}

/**
 * Unfinished on purpose. ADT^A01 sets an in-progress encounter. ADT^A03 calls
 * this and, while it returns the encounter unchanged, the screen says discharge
 * mapping is not finished. See LEARNING.md.
 */
export function applyDischarge(encounter: EncounterDraft, dischargeTime: string | null): EncounterDraft {
  // TODO(Tim): Map an ADT^A03 discharge onto this encounter.
  //
  // Input:
  //   - encounter: the admit-shaped Encounter already built from PV1
  //     (status is "in-progress", period.start may already be set from PV1-44).
  //   - dischargeTime: PV1-45, the raw HL7 timestamp, or null when that field is empty.
  //
  // Output: a new EncounterDraft.
  //   - status is "finished".
  //   - period.start is kept when the input has one.
  //   - period.end is hl7Timestamp(dischargeTime) when that returns a string.
  //   - when dischargeTime is null or not a timestamp, omit period.end.
  //   - do not change class or resourceType.
  //
  // Hints:
  //   - hl7Timestamp is exported from src/hl7/encoding.ts. 20260302150000
  //     becomes 2026-03-02T15:00:00. Do not add a timezone.
  //   - Return a copy. Do not mutate encounter.
  //   - The skipped tests in src/hl7/map.test.ts are the spec.
  //     Remove `.skip`, run `npm test`, and stop when those tests pass.
  //
  // Delete the next line once dischargeTime is read. It only keeps this stub type-checking.
  void dischargeTime;
  return encounter;
}

function mapPatient(message: Hl7Message): FhirPatientShape | null {
  const pid = segment(message, "PID");
  if (!pid) return null;
  const id = value(message, "PID", 3, 1);
  const identifierType = value(message, "PID", 3, 5);
  const assigner = value(message, "PID", 3, 4);
  const family = value(message, "PID", 5, 1);
  const given = [value(message, "PID", 5, 2), value(message, "PID", 5, 3)].filter((part) => part.length > 0);
  const birth = hl7Timestamp(value(message, "PID", 7, 1));
  const gender = GENDER[value(message, "PID", 8, 1).toUpperCase()];
  return {
    resourceType: "Patient",
    identifier: id ? [{ value: id, ...(identifierType ? { type: identifierType } : {}), ...(assigner ? { assigner } : {}) }] : [],
    name: family || given.length > 0 ? [{ ...(family ? { family } : {}), ...(given.length > 0 ? { given } : {}) }] : [],
    ...(birth ? { birthDate: birth } : {}),
    ...(gender ? { gender } : {}),
  };
}

function mapEncounter(message: Hl7Message): EncounterDraft | null {
  const pv1 = segment(message, "PV1");
  if (!pv1) return null;
  const patientClass = value(message, "PV1", 2, 1).toUpperCase();
  const mappedClass = PATIENT_CLASS[patientClass];
  const start = hl7Timestamp(value(message, "PV1", 44, 1));
  const encounter: EncounterDraft = {
    resourceType: "Encounter",
    status: "in-progress",
    ...(patientClass
      ? { class: mappedClass ?? { code: patientClass, display: patientClass } }
      : {}),
    ...(start ? { period: { start } } : {}),
  };
  if (messageCode(message).trigger === "A03") {
    const discharge = value(message, "PV1", 45, 1);
    return applyDischarge(encounter, discharge || null);
  }
  return encounter;
}

function mapMedication(message: Hl7Message): FhirMedicationRequestShape | null {
  const rxe = segment(message, "RXE");
  if (!rxe) return null;
  const code = value(message, "RXE", 2, 1);
  const text = value(message, "RXE", 2, 2);
  const system = value(message, "RXE", 2, 3);
  const isRxNorm = /rxnorm/i.test(system) || system === RXNORM_SYSTEM;
  const instructions = value(message, "RXE", 7, 1);
  const route = value(message, "RXR", 1, 2) || value(message, "RXR", 1, 1);
  const orderControl = value(message, "ORC", 1, 1).toUpperCase();
  return {
    resourceType: "MedicationRequest",
    status: orderControl === "NW" ? "active" : "unknown",
    intent: "order",
    medicationCodeableConcept: {
      ...(text || code ? { text: text || code } : {}),
      ...(code
        ? {
            coding: [
              {
                ...(isRxNorm ? { system: RXNORM_SYSTEM } : system ? { system } : {}),
                code,
                ...(text ? { display: text } : {}),
              },
            ],
          }
        : {}),
    },
    ...(instructions || route
      ? {
          dosageInstruction: [
            {
              ...(instructions ? { text: instructions } : {}),
              ...(route ? { route: { text: route } } : {}),
            },
          ],
        }
      : {}),
  };
}

export function mapHl7(message: Hl7Message): MappedFhir {
  return {
    patient: mapPatient(message),
    encounter: mapEncounter(message),
    medicationRequest: mapMedication(message),
  };
}

export function medicationRequestToRow(request: FhirMedicationRequestShape, id: string): MedicationRow {
  const coding = request.medicationCodeableConcept.coding?.[0];
  const rxNormCode = coding?.system === RXNORM_SYSTEM ? coding.code ?? null : null;
  const name = request.medicationCodeableConcept.text || coding?.display || coding?.code || "No medication on this resource";
  const dosageText = request.dosageInstruction?.[0]?.text;
  const row: MedicationRow = {
    id,
    source: "MedicationRequest",
    name,
    rxNormCode,
    status: request.status === "active" ? "active" : null,
    authoredOn: null,
    dosageTexts: dosageText ? [dosageText] : [],
    dosage: dosageText ? { text: dosageText } : undefined,
  };
  return row;
}
