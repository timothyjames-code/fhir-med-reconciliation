import type { DosageInstruction, MedicationRow, MedicationSource, PatientSummary } from "./types";

const RXNORM_SYSTEMS = new Set([
  "http://www.nlm.nih.gov/research/umls/rxnorm",
  "urn:oid:2.16.840.1.113883.6.88",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function trimmedString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed || undefined;
}

function finiteNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function formatPatientName(names: unknown): string {
  if (!Array.isArray(names)) return "No name on the Patient resource";
  const records = names.filter(isRecord);
  const official = records.find((name) => name.use === "official");
  const chosen = official ?? records[0];
  if (!chosen) return "No name on the Patient resource";

  const given = Array.isArray(chosen.given)
    ? chosen.given
        .map((part) => trimmedString(part))
        .filter((part): part is string => Boolean(part))
    : [];
  const family = trimmedString(chosen.family) ?? "";
  const assembled = [...given, family].filter(Boolean).join(" ");
  if (assembled) return assembled;
  return trimmedString(chosen.text) ?? "No name on the Patient resource";
}

export function parsePatient(resource: unknown): PatientSummary | null {
  if (!isRecord(resource) || resource.resourceType !== "Patient") return null;
  return {
    id: trimmedString(resource.id) ?? null,
    name: formatPatientName(resource.name),
    birthDate: trimmedString(resource.birthDate) ?? null,
    gender: trimmedString(resource.gender) ?? null,
  };
}

function rxNormCode(codings: unknown): string | null {
  if (!Array.isArray(codings)) return null;
  for (const coding of codings) {
    if (!isRecord(coding)) continue;
    const system = trimmedString(coding.system);
    const code = trimmedString(coding.code);
    if (system && code && RXNORM_SYSTEMS.has(system)) return code;
  }
  return null;
}

function conceptName(concept: unknown): string | undefined {
  if (!isRecord(concept)) return undefined;
  const text = trimmedString(concept.text);
  if (text) return text;
  if (!Array.isArray(concept.coding)) return undefined;
  for (const coding of concept.coding) {
    if (!isRecord(coding)) continue;
    const display = trimmedString(coding.display);
    if (display) return display;
  }
  return undefined;
}

function parseDoseAndRate(value: unknown): NonNullable<DosageInstruction["doseAndRate"]>[number] | undefined {
  if (!isRecord(value) || !isRecord(value.doseQuantity)) return undefined;
  const doseQuantity: { value?: number; unit?: string } = {};
  const amount = finiteNumber(value.doseQuantity.value);
  const unit = trimmedString(value.doseQuantity.unit);
  if (amount !== undefined) doseQuantity.value = amount;
  if (unit) doseQuantity.unit = unit;
  if (doseQuantity.value === undefined && !doseQuantity.unit) return undefined;
  return { doseQuantity };
}

function parseTiming(value: unknown): DosageInstruction["timing"] | undefined {
  if (!isRecord(value)) return undefined;
  const timing: NonNullable<DosageInstruction["timing"]> = {};
  if (isRecord(value.code)) {
    const text = trimmedString(value.code.text);
    if (text) timing.code = { text };
  }
  if (isRecord(value.repeat)) {
    const repeat: NonNullable<NonNullable<DosageInstruction["timing"]>["repeat"]> = {};
    const frequency = finiteNumber(value.repeat.frequency);
    const period = finiteNumber(value.repeat.period);
    const periodUnit = trimmedString(value.repeat.periodUnit);
    if (frequency !== undefined) repeat.frequency = frequency;
    if (period !== undefined) repeat.period = period;
    if (periodUnit) repeat.periodUnit = periodUnit;
    if (repeat.frequency !== undefined || repeat.period !== undefined || repeat.periodUnit) {
      timing.repeat = repeat;
    }
  }
  if (!timing.code && !timing.repeat) return undefined;
  return timing;
}

function parseDosage(value: unknown): DosageInstruction | undefined {
  if (!isRecord(value)) return undefined;
  const dosage: DosageInstruction = {};
  const text = trimmedString(value.text);
  if (text) dosage.text = text;
  if (isRecord(value.route)) {
    const routeText = trimmedString(value.route.text);
    if (routeText) dosage.route = { text: routeText };
  }
  if (Array.isArray(value.doseAndRate)) {
    const doseAndRate = value.doseAndRate
      .map((entry) => parseDoseAndRate(entry))
      .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));
    if (doseAndRate.length > 0) dosage.doseAndRate = doseAndRate;
  }
  const timing = parseTiming(value.timing);
  if (timing) dosage.timing = timing;
  if (!dosage.text && !dosage.route && !dosage.doseAndRate && !dosage.timing) return undefined;
  return dosage;
}

function containedMedication(resource: Record<string, unknown>, reference: string | undefined): Record<string, unknown> | undefined {
  if (!reference?.startsWith("#") || !Array.isArray(resource.contained)) return undefined;
  const id = reference.slice(1);
  return resource.contained.find(
    (entry): entry is Record<string, unknown> =>
      isRecord(entry) && entry.resourceType === "Medication" && entry.id === id,
  );
}

function medicationIdentity(resource: Record<string, unknown>): {
  name: string;
  rxNormCode: string | null;
  unresolvedMedicationId?: string;
} {
  const concept = resource.medicationCodeableConcept;
  let name = conceptName(concept);
  let code = rxNormCode(isRecord(concept) ? concept.coding : undefined);

  const reference = isRecord(resource.medicationReference) ? resource.medicationReference : undefined;
  const referenceDisplay = trimmedString(reference?.display);
  const referenceId = trimmedString(reference?.reference);
  if (!name && referenceDisplay) name = referenceDisplay;

  const contained = containedMedication(resource, referenceId);
  const containedCode = contained && isRecord(contained.code) ? contained.code : undefined;
  if (!name) name = conceptName(containedCode);
  if (!code) code = rxNormCode(containedCode?.coding);

  if (!name && referenceId) name = referenceId;
  const relativeId = referenceId?.match(/^Medication\/([^/]+)$/)?.[1];
  return {
    name: name ?? "No medication on this resource",
    rxNormCode: code,
    unresolvedMedicationId: relativeId && !code ? relativeId : undefined,
  };
}

export function readMedicationResource(
  resource: unknown,
): { id: string; name: string; rxNormCode: string | null } | null {
  if (!isRecord(resource) || resource.resourceType !== "Medication") return null;
  const id = trimmedString(resource.id);
  if (!id) return null;
  const code = isRecord(resource.code) ? resource.code : undefined;
  return {
    id,
    name: conceptName(code) ?? "No medication on this resource",
    rxNormCode: rxNormCode(code?.coding),
  };
}

export function fillReferencedMedications(rows: MedicationRow[], resources: unknown[]): MedicationRow[] {
  const byId = new Map<string, { name: string; rxNormCode: string | null }>();
  for (const resource of resources) {
    const medication = readMedicationResource(resource);
    if (medication) byId.set(medication.id, medication);
  }
  return rows.map((row) => {
    if (!row.unresolvedMedicationId) return row;
    const found = byId.get(row.unresolvedMedicationId);
    if (!found) return row;
    const rawReference = `Medication/${row.unresolvedMedicationId}`;
    return {
      ...row,
      name: row.name === rawReference ? found.name : row.name,
      rxNormCode: row.rxNormCode ?? found.rxNormCode,
      unresolvedMedicationId: undefined,
    };
  });
}

function authoredOn(resource: Record<string, unknown>, source: MedicationSource): string | null {
  if (source === "MedicationRequest") return trimmedString(resource.authoredOn) ?? null;
  const effectiveDateTime = trimmedString(resource.effectiveDateTime);
  if (effectiveDateTime) return effectiveDateTime;
  if (isRecord(resource.effectivePeriod)) {
    const start = trimmedString(resource.effectivePeriod.start);
    if (start) return start;
  }
  return trimmedString(resource.dateAsserted) ?? null;
}

export function parseMedication(resource: unknown, index: number): MedicationRow | null {
  if (!isRecord(resource)) return null;
  if (resource.resourceType !== "MedicationRequest" && resource.resourceType !== "MedicationStatement") {
    return null;
  }
  const source = resource.resourceType;
  const identity = medicationIdentity(resource);
  const instructions = Array.isArray(resource.dosageInstruction) ? resource.dosageInstruction : [];
  const parsed = instructions
    .map((instruction) => parseDosage(instruction))
    .filter((instruction): instruction is DosageInstruction => Boolean(instruction));
  const dosageTexts = parsed
    .map((instruction) => instruction.text)
    .filter((text): text is string => Boolean(text));
  const id = trimmedString(resource.id);

  return {
    id: id ? `${source}/${id}` : `${source}#${index}`,
    source,
    name: identity.name,
    rxNormCode: identity.rxNormCode,
    status: trimmedString(resource.status) ?? null,
    authoredOn: authoredOn(resource, source),
    dosageTexts,
    dosage: parsed[0],
    unresolvedMedicationId: identity.unresolvedMedicationId,
  };
}
