import type { MedicationRow } from "./types";

const RXNAV_ORIGIN = "https://rxnav.nlm.nih.gov/REST";

export interface RxNormIngredient {
  rxcui: string;
  name: string;
  tty: "IN" | "MIN";
}

export interface TherapeuticClass {
  classId: string;
  name: string;
}

export interface Normalization {
  status: "normalized" | "not-normalized";
  rxcui: string | null;
  rxNormName: string | null;
  tty: string | null;
  match: "code" | "name" | null;
  ingredients: RxNormIngredient[];
  classes: TherapeuticClass[];
  reason: string | null;
}

export interface ReviewedRow extends MedicationRow {
  normalization: Normalization;
}

export interface RxNavClient {
  properties(rxcui: string): Promise<unknown>;
  approximateTerm(term: string): Promise<unknown>;
  related(rxcui: string, tty: "IN" | "MIN"): Promise<unknown>;
  vaClass(rxcui: string): Promise<unknown>;
}

export function propertiesUrl(rxcui: string): string {
  return `${RXNAV_ORIGIN}/rxcui/${encodeURIComponent(rxcui)}/properties.json`;
}

export function approximateTermUrl(term: string): string {
  const params = new URLSearchParams({ term, maxEntries: "5" });
  return `${RXNAV_ORIGIN}/approximateTerm.json?${params}`;
}

export function relatedUrl(rxcui: string, tty: "IN" | "MIN"): string {
  const params = new URLSearchParams({ tty });
  return `${RXNAV_ORIGIN}/rxcui/${encodeURIComponent(rxcui)}/related.json?${params}`;
}

export function vaClassUrl(rxcui: string): string {
  const params = new URLSearchParams({
    rxcui,
    relaSource: "VA",
    rela: "has_VAClass",
  });
  return `${RXNAV_ORIGIN}/rxclass/class/byRxcui.json?${params}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asList(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (isRecord(value)) return [value];
  return [];
}

function text(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed || null;
}

export function parseProperties(
  payload: unknown,
): { rxcui: string; name: string; tty: string | null } | null {
  if (!isRecord(payload) || !isRecord(payload.properties)) return null;
  const rxcui = text(payload.properties.rxcui);
  const name = text(payload.properties.name);
  if (!rxcui || !name) return null;
  return { rxcui, name, tty: text(payload.properties.tty) };
}

export function parseApproximateRxcui(payload: unknown): string | null {
  if (!isRecord(payload) || !isRecord(payload.approximateGroup)) return null;
  const candidates = asList(payload.approximateGroup.candidate).filter(
    isRecord,
  );
  if (candidates.length === 0) return null;
  const ranked = [...candidates].sort(
    (left, right) => rank(left) - rank(right),
  );
  const best = ranked[0];
  return best ? text(best.rxcui) : null;
}

function rank(candidate: Record<string, unknown>): number {
  const value = text(candidate.rank);
  if (!value) return Number.MAX_SAFE_INTEGER;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : Number.MAX_SAFE_INTEGER;
}

export function parseRelated(
  payload: unknown,
  tty: "IN" | "MIN",
): RxNormIngredient[] {
  if (!isRecord(payload) || !isRecord(payload.relatedGroup)) return [];
  const groups = asList(payload.relatedGroup.conceptGroup);
  const ingredients: RxNormIngredient[] = [];
  for (const group of groups) {
    if (!isRecord(group) || group.tty !== tty) continue;
    for (const concept of asList(group.conceptProperties)) {
      if (!isRecord(concept)) continue;
      const rxcui = text(concept.rxcui);
      const name = text(concept.name);
      if (!rxcui || !name) continue;
      ingredients.push({ rxcui, name, tty });
    }
  }
  return dedupeIngredients(ingredients);
}

export function parseVaClasses(payload: unknown): TherapeuticClass[] {
  if (!isRecord(payload)) return [];
  const list = isRecord(payload.rxclassDrugInfoList)
    ? payload.rxclassDrugInfoList.rxclassDrugInfo
    : undefined;
  const classes: TherapeuticClass[] = [];
  const seen = new Set<string>();
  for (const item of asList(list)) {
    if (!isRecord(item) || !isRecord(item.rxclassMinConceptItem)) continue;
    const concept = item.rxclassMinConceptItem;
    const classId = text(concept.classId);
    const name = text(concept.className);
    if (!classId || !name || seen.has(classId)) continue;
    seen.add(classId);
    classes.push({ classId, name });
  }
  return classes;
}

function dedupeIngredients(
  ingredients: RxNormIngredient[],
): RxNormIngredient[] {
  const seen = new Set<string>();
  const result: RxNormIngredient[] = [];
  for (const ingredient of ingredients) {
    const key = `${ingredient.tty}:${ingredient.rxcui}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(ingredient);
  }
  return result;
}

export function selectIngredients(
  ins: RxNormIngredient[],
  mins: RxNormIngredient[],
): RxNormIngredient[] {
  const keptMins = mins.length === 1 ? mins : [];
  return dedupeIngredients([...ins, ...keptMins]);
}

function notNormalized(reason: string): Normalization {
  return {
    status: "not-normalized",
    rxcui: null,
    rxNormName: null,
    tty: null,
    match: null,
    ingredients: [],
    classes: [],
    reason,
  };
}

const SKIPPED_NAMES = new Set(["no medication on this resource"]);

export function rxNormCodeOnRow(row: MedicationRow): string | null {
  const code = row.rxNormCode?.trim() ?? "";
  return /^\d{1,10}$/.test(code) ? code : null;
}

function lookupName(row: MedicationRow): string | null {
  const name = row.name.trim().replace(/\s+/g, " ");
  if (name.length < 2) return null;
  if (SKIPPED_NAMES.has(name.toLowerCase())) return null;
  if (name.startsWith("Medication/")) return null;
  return name;
}

async function conceptDetails(
  client: RxNavClient,
  rxcui: string,
  match: "code" | "name",
): Promise<Normalization> {
  let properties: { rxcui: string; name: string; tty: string | null };
  let ins: unknown;
  let mins: unknown;
  let classesPayload: unknown;
  try {
    const parsed = parseProperties(await client.properties(rxcui));
    if (!parsed)
      return notNormalized(
        "RxNav did not return a concept for this RxNorm code.",
      );
    properties = parsed;
    [ins, mins, classesPayload] = await Promise.all([
      client.related(properties.rxcui, "IN"),
      client.related(properties.rxcui, "MIN"),
      client.vaClass(properties.rxcui),
    ]);
  } catch {
    return notNormalized("The RxNav request failed.");
  }
  return {
    status: "normalized",
    rxcui: properties.rxcui,
    rxNormName: properties.name,
    tty: properties.tty,
    match,
    ingredients: selectIngredients(
      parseRelated(ins, "IN"),
      parseRelated(mins, "MIN"),
    ),
    classes: parseVaClasses(classesPayload),
    reason: null,
  };
}

export function nameMatchesIngredient(
  name: string,
  ingredients: RxNormIngredient[],
): boolean {
  const lowerName = name.toLowerCase();
  return ingredients.some((ingredient) => {
    const firstWord = ingredient.name.toLowerCase().split(" ")[0] ?? "";
    return firstWord.length > 0 && lowerName.includes(firstWord);
  });
}

export async function normalizeRow(
  row: MedicationRow,
  client: RxNavClient,
): Promise<Normalization> {
  const code = rxNormCodeOnRow(row);
  if (code) return conceptDetails(client, code, "code");
  const name = lookupName(row);
  if (!name)
    return notNormalized("There is no RxNorm code or drug name to look up.");
  try {
    const rxcui = parseApproximateRxcui(await client.approximateTerm(name));
    if (!rxcui) return notNormalized("RxNav returned no name match.");
    const normalized = await conceptDetails(client, rxcui, "name");
    if (
      normalized.status === "not-normalized" &&
      normalized.reason ===
        "RxNav did not return a concept for this RxNorm code."
    ) {
      return notNormalized("RxNav returned a name match that had no concept.");
    }
    if (
      normalized.status === "normalized" &&
      !nameMatchesIngredient(name, normalized.ingredients)
    ) {
      return notNormalized(
        "RxNav's name match did not include an ingredient from the medication name.",
      );
    }
    return normalized;
  } catch {
    return notNormalized("The RxNav request failed.");
  }
}

async function mapPool<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  if (items.length === 0) return [];
  const results: R[] = [];
  let next = 0;
  async function worker(): Promise<void> {
    for (;;) {
      const index = next;
      next += 1;
      if (index >= items.length) return;
      const item = items[index];
      if (item === undefined) return;
      results[index] = await fn(item);
    }
  }
  const workers = Math.max(1, Math.min(limit, items.length));
  await Promise.all(Array.from({ length: workers }, () => worker()));
  return results;
}

export async function normalizeMedications(
  rows: readonly MedicationRow[],
  client: RxNavClient,
): Promise<ReviewedRow[]> {
  return mapPool(rows, 4, async (row) => ({
    ...row,
    normalization: await normalizeRow(row, client),
  }));
}

async function fetchJson(url: string): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url);
  } catch {
    throw new Error("The RxNav request failed.");
  }
  if (!response.ok) throw new Error(`RxNav returned HTTP ${response.status}.`);
  return response.json() as Promise<unknown>;
}

export function createRxNavClient(load: (url: string) => Promise<unknown>): {
  client: RxNavClient;
  clear: () => void;
} {
  const cache = new Map<string, Promise<unknown>>();
  function cached(url: string): Promise<unknown> {
    const hit = cache.get(url);
    if (hit) return hit;
    const pending = load(url);
    cache.set(url, pending);
    return pending;
  }
  return {
    clear: () => cache.clear(),
    client: {
      properties: (rxcui) => cached(propertiesUrl(rxcui)),
      approximateTerm: (term) => cached(approximateTermUrl(term)),
      related: (rxcui, tty) => cached(relatedUrl(rxcui, tty)),
      vaClass: (rxcui) => cached(vaClassUrl(rxcui)),
    },
  };
}

const session = createRxNavClient(fetchJson);

export const sessionRxNav: RxNavClient = session.client;

export function clearRxNavCache(): void {
  session.clear();
}
