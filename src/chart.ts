import { errorMessage } from "./errors";
import { fillReferencedMedications, parseMedication, parsePatient } from "./parse";
import type { ChartData, ChartNotice, MedicationRow, MedicationSource } from "./types";

export const PAGE_LIMIT = 10;

export interface FhirPageOptions {
  pageLimit?: number;
  onPage?: (page: unknown) => void;
}

export interface FhirPatientClient {
  patient: {
    read: () => Promise<unknown>;
    request: (url: string, options?: FhirPageOptions) => Promise<unknown>;
  };
  request?: (url: string) => Promise<unknown>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function outcomeMessage(resource: Record<string, unknown>): string {
  if (!Array.isArray(resource.issue)) return "The sandbox returned an OperationOutcome.";
  const parts: string[] = [];
  for (const issue of resource.issue) {
    if (!isRecord(issue)) continue;
    const details = isRecord(issue.details) ? trimmed(issue.details.text) : undefined;
    const diagnostics = trimmed(issue.diagnostics);
    const line = details || diagnostics;
    if (line) parts.push(line);
  }
  return parts.join(" ") || "The sandbox returned an OperationOutcome.";
}

function trimmed(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.trim();
  return text || undefined;
}

interface PageRead {
  resources: unknown[];
  hasNext: boolean;
}

function readPage(page: unknown, resourceType: MedicationSource): PageRead {
  if (!isRecord(page) || page.resourceType !== "Bundle") return { resources: [], hasNext: false };
  const resources: unknown[] = [];
  if (Array.isArray(page.entry)) {
    for (const entry of page.entry) {
      if (!isRecord(entry) || !isRecord(entry.resource)) continue;
      if (entry.resource.resourceType === resourceType) resources.push(entry.resource);
    }
  }
  const hasNext =
    Array.isArray(page.link) &&
    page.link.some((link) => isRecord(link) && link.relation === "next" && typeof link.url === "string");
  return { resources, hasNext };
}

interface SearchOutcome {
  rows: MedicationRow[];
  truncated: boolean;
  error: string | null;
}

async function searchMedications(client: FhirPatientClient, source: MedicationSource): Promise<SearchOutcome> {
  try {
    const resources: unknown[] = [];
    let pages = 0;
    let truncated = false;
    const result = await client.patient.request(source, {
      pageLimit: PAGE_LIMIT,
      onPage: (page) => {
        pages += 1;
        const read = readPage(page, source);
        resources.push(...read.resources);
        if (pages >= PAGE_LIMIT && read.hasNext) truncated = true;
      },
    });
    if (isRecord(result) && result.resourceType === "OperationOutcome") {
      throw new Error(outcomeMessage(result));
    }
    const rows = resources
      .map((resource, index) => parseMedication(resource, index))
      .filter((row): row is MedicationRow => row !== null);
    return { rows, truncated, error: null };
  } catch (error) {
    return { rows: [], truncated: false, error: errorMessage(error) };
  }
}

function resourcesFromBundle(payload: unknown): unknown[] {
  if (!isRecord(payload) || payload.resourceType !== "Bundle" || !Array.isArray(payload.entry)) return [];
  return payload.entry
    .filter((entry): entry is Record<string, unknown> => isRecord(entry) && isRecord(entry.resource))
    .map((entry) => entry.resource);
}

async function resolveMedicationReferences(
  client: FhirPatientClient,
  rows: MedicationRow[],
): Promise<{ rows: MedicationRow[]; notice: string | null }> {
  const ids = [
    ...new Set(
      rows
        .map((row) => row.unresolvedMedicationId)
        .filter((id): id is string => typeof id === "string" && id.length > 0),
    ),
  ];
  if (ids.length === 0 || !client.request) return { rows, notice: null };
  try {
    const result = await client.request(`Medication?_id=${ids.join(",")}&_count=${ids.length}`);
    return { rows: fillReferencedMedications(rows, resourcesFromBundle(result)), notice: null };
  } catch (error) {
    return {
      rows,
      notice: `Referenced Medication resources could not be loaded: ${errorMessage(error)}`,
    };
  }
}

export async function loadChart(client: FhirPatientClient): Promise<ChartData> {
  const patient = parsePatient(await client.patient.read());
  if (!patient) throw new Error("The sandbox response was not a Patient resource.");

  const [requests, statements] = await Promise.all([
    searchMedications(client, "MedicationRequest"),
    searchMedications(client, "MedicationStatement"),
  ]);

  if (requests.error && statements.error) {
    throw new Error(
      `MedicationRequest could not be loaded: ${requests.error} MedicationStatement could not be loaded: ${statements.error}`,
    );
  }

  const resolved = await resolveMedicationReferences(client, [...requests.rows, ...statements.rows]);
  const notices: ChartNotice[] = [];
  if (resolved.notice) {
    notices.push({ id: "medication-reference", tone: "warning", text: resolved.notice });
  }
  if (requests.error) {
    notices.push({
      id: "request-error",
      tone: "warning",
      text: `MedicationRequest could not be loaded: ${requests.error}`,
    });
  }
  if (statements.error) {
    notices.push({
      id: "statement-error",
      tone: "warning",
      text: `MedicationStatement could not be loaded: ${statements.error}`,
    });
  }
  if (requests.truncated) {
    notices.push({
      id: "request-truncated",
      tone: "info",
      text: `MedicationRequest: stopped after ${PAGE_LIMIT} pages. Later pages were not loaded.`,
    });
  }
  if (statements.truncated) {
    notices.push({
      id: "statement-truncated",
      tone: "info",
      text: `MedicationStatement: stopped after ${PAGE_LIMIT} pages. Later pages were not loaded.`,
    });
  }

  return {
    patient,
    medications: resolved.rows,
    notices,
  };
}
