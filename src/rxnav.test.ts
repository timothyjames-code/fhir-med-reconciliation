import { describe, expect, it, vi } from "vitest";
import type { MedicationRow } from "./types";
import {
  approximateTermUrl,
  createRxNavClient,
  normalizeMedications,
  normalizeRow,
  parseApproximateRxcui,
  parseProperties,
  parseRelated,
  parseVaClasses,
  propertiesUrl,
  relatedUrl,
  selectIngredients,
  vaClassUrl,
  type RxNavClient,
} from "./rxnav";

const lisinoprilProperties = {
  properties: { rxcui: "314076", name: "lisinopril 10 MG Oral Tablet", tty: "SCD" },
};

const lisinoprilIn = {
  relatedGroup: {
    conceptGroup: [{ tty: "IN", conceptProperties: [{ rxcui: "29046", name: "lisinopril" }] }],
  },
};

const emptyMin = { relatedGroup: { conceptGroup: [{ tty: "MIN" }] } };

const aceClass = {
  rxclassDrugInfoList: {
    rxclassDrugInfo: {
      rela: "has_VAClass",
      rxclassMinConceptItem: { classId: "CV800", className: "ACE INHIBITORS", classType: "VA" },
    },
  },
};

function row(partial: Partial<MedicationRow>): MedicationRow {
  return {
    id: "MedicationRequest/1",
    source: "MedicationRequest",
    name: "Lisinopril 10 MG Oral Tablet",
    rxNormCode: "314076",
    status: "active",
    authoredOn: "2024-01-15",
    dosageTexts: [],
    dosage: undefined,
    ...partial,
  };
}

function client(overrides: Partial<RxNavClient> = {}): RxNavClient {
  return {
    properties: () => Promise.resolve(lisinoprilProperties),
    approximateTerm: () => Promise.reject(new Error("approximateTerm should not be called")),
    related: (_rxcui, tty) => Promise.resolve(tty === "IN" ? lisinoprilIn : emptyMin),
    vaClass: () => Promise.resolve(aceClass),
    ...overrides,
  };
}

describe("RxNav URLs", () => {
  it("points at the live properties, approximateTerm, related, and VA class routes", () => {
    expect(propertiesUrl("314076")).toBe("https://rxnav.nlm.nih.gov/REST/rxcui/314076/properties.json");
    expect(approximateTermUrl("lisinopril 10 MG")).toBe(
      "https://rxnav.nlm.nih.gov/REST/approximateTerm.json?term=lisinopril+10+MG&maxEntries=5",
    );
    expect(relatedUrl("314076", "IN")).toBe(
      "https://rxnav.nlm.nih.gov/REST/rxcui/314076/related.json?tty=IN",
    );
    expect(relatedUrl("314076", "MIN")).toBe(
      "https://rxnav.nlm.nih.gov/REST/rxcui/314076/related.json?tty=MIN",
    );
    expect(vaClassUrl("314076")).toBe(
      "https://rxnav.nlm.nih.gov/REST/rxclass/class/byRxcui.json?rxcui=314076&relaSource=VA&rela=has_VAClass",
    );
  });
});

describe("RxNav parsers", () => {
  it("reads a concept, a name match, ingredients, and unique VA classes", () => {
    expect(parseProperties(lisinoprilProperties)).toEqual({
      rxcui: "314076",
      name: "lisinopril 10 MG Oral Tablet",
      tty: "SCD",
    });
    expect(parseProperties({})).toBeNull();
    expect(parseApproximateRxcui({ approximateGroup: { candidate: { rxcui: "314076", rank: "1" } } })).toBe(
      "314076",
    );
    expect(
      parseApproximateRxcui({
        approximateGroup: {
          candidate: [
            { rxcui: "111", rank: "3" },
            { rxcui: "314076", rank: "1" },
          ],
        },
      }),
    ).toBe("314076");
    expect(parseApproximateRxcui({})).toBeNull();
    expect(parseRelated(lisinoprilIn, "IN")).toEqual([{ rxcui: "29046", name: "lisinopril", tty: "IN" }]);
    expect(parseVaClasses(aceClass)).toEqual([{ classId: "CV800", name: "ACE INHIBITORS" }]);
    expect(
      parseVaClasses({
        rxclassDrugInfoList: {
          rxclassDrugInfo: [
            { rxclassMinConceptItem: { classId: "CV800", className: "ACE INHIBITORS" } },
            { rxclassMinConceptItem: { classId: "CV800", className: "ACE INHIBITORS" } },
          ],
        },
      }),
    ).toEqual([{ classId: "CV800", name: "ACE INHIBITORS" }]);
  });

  it("keeps a single MIN and drops the long MIN list RxNav returns for one ingredient", () => {
    const ins = [{ rxcui: "5487", name: "hydrochlorothiazide", tty: "IN" as const }];
    expect(selectIngredients(ins, [{ rxcui: "214618", name: "hydrochlorothiazide / lisinopril", tty: "MIN" }])).toEqual([
      ...ins,
      { rxcui: "214618", name: "hydrochlorothiazide / lisinopril", tty: "MIN" },
    ]);
    expect(
      selectIngredients(ins, [
        { rxcui: "214618", name: "hydrochlorothiazide / lisinopril", tty: "MIN" },
        { rxcui: "214619", name: "hydrochlorothiazide / losartan", tty: "MIN" },
      ]),
    ).toEqual(ins);
  });
});

describe("normalizeRow", () => {
  it("uses the RxNorm code on the row and does not search by name", async () => {
    const approximateTerm = vi.fn();
    const normalized = await normalizeRow(row({}), client({ approximateTerm }));
    expect(approximateTerm).not.toHaveBeenCalled();
    expect(normalized).toMatchObject({
      status: "normalized",
      rxcui: "314076",
      rxNormName: "lisinopril 10 MG Oral Tablet",
      match: "code",
      ingredients: [{ rxcui: "29046", name: "lisinopril", tty: "IN" }],
      classes: [{ classId: "CV800", name: "ACE INHIBITORS" }],
    });
  });

  it("resolves by name when the resource has no RxNorm code", async () => {
    const normalized = await normalizeRow(
      row({ rxNormCode: null, name: "Lisinopril 10 MG Oral Tablet" }),
      client({
        approximateTerm: () => Promise.resolve({ approximateGroup: { candidate: [{ rxcui: "314076", rank: "1" }] } }),
      }),
    );
    expect(normalized).toMatchObject({ status: "normalized", match: "name", rxcui: "314076" });
  });

  it("marks a bad code as not normalized instead of guessing from the name", async () => {
    const approximateTerm = vi.fn();
    const normalized = await normalizeRow(
      row({ rxNormCode: "999999", name: "Lisinopril 10 MG Oral Tablet" }),
      client({ properties: () => Promise.resolve({}), approximateTerm }),
    );
    expect(approximateTerm).not.toHaveBeenCalled();
    expect(normalized.status).toBe("not-normalized");
    expect(normalized.ingredients).toEqual([]);
    expect(normalized.classes).toEqual([]);
  });

  it("marks a failed request as not normalized", async () => {
    const normalized = await normalizeRow(row({}), client({ properties: () => Promise.reject(new Error("down")) }));
    expect(normalized).toMatchObject({ status: "not-normalized", reason: "The RxNav request failed." });
  });

  it("does not look up a reference that never resolved to a name", async () => {
    const approximateTerm = vi.fn();
    const normalized = await normalizeRow(
      row({ rxNormCode: null, name: "Medication/abc" }),
      client({ approximateTerm }),
    );
    expect(approximateTerm).not.toHaveBeenCalled();
    expect(normalized.status).toBe("not-normalized");
  });
});

describe("normalizeMedications", () => {
  it("keeps row order", async () => {
    const rows = await normalizeMedications(
      [row({ id: "a", name: "First" }), row({ id: "b", rxNormCode: null, name: "No medication on this resource" })],
      client(),
    );
    expect(rows.map((item) => item.id)).toEqual(["a", "b"]);
    expect(rows[0]?.normalization.status).toBe("normalized");
    expect(rows[1]?.normalization.status).toBe("not-normalized");
  });
});

describe("RxNav session cache", () => {
  it("reuses a lookup, including a failed one, until the cache is cleared", async () => {
    let calls = 0;
    const { client: cached, clear } = createRxNavClient(() => {
      calls += 1;
      return Promise.reject(new Error("down"));
    });
    await expect(cached.properties("314076")).rejects.toThrow("down");
    await expect(cached.properties("314076")).rejects.toThrow("down");
    expect(calls).toBe(1);
    clear();
    await expect(cached.properties("314076")).rejects.toThrow("down");
    expect(calls).toBe(2);
  });
});
