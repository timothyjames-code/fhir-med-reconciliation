import { describe, expect, it } from "vitest";
import { loadChart, PAGE_LIMIT, type FhirPageOptions, type FhirPatientClient } from "./chart";

const patient = {
  resourceType: "Patient",
  id: "example-patient",
  name: [{ use: "official", given: ["Alex"], family: "Sample" }],
  birthDate: "1980-04-12",
  gender: "female",
};

function bundle(resources: unknown[], next?: string) {
  return {
    resourceType: "Bundle",
    link: next ? [{ relation: "next", url: next }] : [{ relation: "self", url: "https://example.test" }],
    entry: resources.map((resource) => ({ resource })),
  };
}

function client(options: {
  patient?: unknown;
  patientError?: unknown;
  pages?: Partial<Record<"MedicationRequest" | "MedicationStatement", unknown[]>>;
  failures?: Partial<Record<"MedicationRequest" | "MedicationStatement", unknown>>;
  outcomes?: Partial<Record<"MedicationRequest" | "MedicationStatement", unknown>>;
}): FhirPatientClient {
  return {
    patient: {
      read: () => {
        if (options.patientError) return Promise.reject(options.patientError);
        return Promise.resolve(options.patient ?? patient);
      },
      request: (url, fhirOptions?: FhirPageOptions) => {
        const source = url as "MedicationRequest" | "MedicationStatement";
        if (options.failures?.[source]) return Promise.reject(options.failures[source]);
        if (options.outcomes?.[source]) return Promise.resolve(options.outcomes[source]);
        const pages = options.pages?.[source] ?? [];
        const limit = fhirOptions?.pageLimit ?? 1;
        for (const page of pages.slice(0, limit)) fhirOptions?.onPage?.(page);
        return Promise.resolve(null);
      },
    },
  };
}

const lisinopril = {
  resourceType: "MedicationRequest",
  id: "req-1",
  status: "active",
  authoredOn: "2024-01-15",
  medicationCodeableConcept: {
    text: "Lisinopril 10 MG Oral Tablet",
    coding: [{ system: "http://www.nlm.nih.gov/research/umls/rxnorm", code: "314076" }],
  },
  dosageInstruction: [{ text: "Take 1 tablet by mouth once daily" }],
};

const acetaminophen = {
  resourceType: "MedicationStatement",
  id: "stmt-1",
  status: "active",
  dateAsserted: "2024-02-02",
  medicationCodeableConcept: { text: "Acetaminophen" },
};

describe("loadChart", () => {
  it("lists MedicationRequest rows before MedicationStatement rows", async () => {
    const chart = await loadChart(
      client({
        pages: {
          MedicationRequest: [bundle([lisinopril])],
          MedicationStatement: [bundle([acetaminophen])],
        },
      }),
    );
    expect(chart.patient.name).toBe("Alex Sample");
    expect(chart.medications.map((row) => row.name)).toEqual([
      "Lisinopril 10 MG Oral Tablet",
      "Acetaminophen",
    ]);
    expect(chart.notices).toEqual([]);
  });

  it("returns an empty medication list when both searches succeed with nothing", async () => {
    const chart = await loadChart(client({ pages: {} }));
    expect(chart.medications).toEqual([]);
    expect(chart.notices).toEqual([]);
  });

  it("keeps the search that worked and reports the one that failed", async () => {
    const chart = await loadChart(
      client({
        pages: { MedicationRequest: [bundle([lisinopril])] },
        failures: { MedicationStatement: new Error("statement down") },
      }),
    );
    expect(chart.medications).toHaveLength(1);
    expect(chart.notices).toEqual([
      {
        id: "statement-error",
        tone: "warning",
        text: "MedicationStatement could not be loaded: statement down",
      },
    ]);
  });

  it("fails the chart when both medication searches fail", async () => {
    await expect(
      loadChart(
        client({
          failures: {
            MedicationRequest: new Error("request down"),
            MedicationStatement: "nope",
          },
        }),
      ),
    ).rejects.toThrow(/request down/);
  });

  it("reports an OperationOutcome instead of an empty list", async () => {
    const chart = await loadChart(
      client({
        pages: { MedicationRequest: [bundle([lisinopril])] },
        outcomes: {
          MedicationStatement: {
            resourceType: "OperationOutcome",
            issue: [{ diagnostics: "not supported" }],
          },
        },
      }),
    );
    expect(chart.notices[0]?.text).toContain("not supported");
  });

  it("says when a search stopped at the page limit", async () => {
    const pages = Array.from({ length: PAGE_LIMIT }, (_, index) =>
      bundle(
        [{ ...lisinopril, id: `req-${index}` }],
        index === PAGE_LIMIT - 1 ? "https://example.test/next" : undefined,
      ),
    );
    const chart = await loadChart(client({ pages: { MedicationRequest: pages } }));
    expect(chart.medications).toHaveLength(PAGE_LIMIT);
    expect(chart.notices.map((notice) => notice.id)).toEqual(["request-truncated"]);
  });

  it("rejects a response that is not a Patient", async () => {
    await expect(loadChart(client({ patient: { resourceType: "Bundle" } }))).rejects.toThrow(
      /not a Patient/,
    );
  });

  it("fills a Medication reference from one Medication search", async () => {
    const chart = await loadChart({
      ...client({
        pages: {
          MedicationRequest: [
            bundle([
              {
                resourceType: "MedicationRequest",
                id: "req-ref",
                status: "completed",
                authoredOn: "2023-12-05",
                medicationReference: { reference: "Medication/med-1" },
              },
            ]),
          ],
        },
      }),
      request: () =>
        Promise.resolve({
          resourceType: "Bundle",
          entry: [
            {
              resource: {
                resourceType: "Medication",
                id: "med-1",
                code: {
                  text: "sodium fluoride 0.0272 MG/MG Oral Gel",
                  coding: [
                    {
                      system: "http://www.nlm.nih.gov/research/umls/rxnorm",
                      code: "1535362",
                    },
                  ],
                },
              },
            },
          ],
        }),
    });
    expect(chart.medications[0]).toMatchObject({
      name: "sodium fluoride 0.0272 MG/MG Oral Gel",
      rxNormCode: "1535362",
    });
    expect(chart.medications[0]?.unresolvedMedicationId).toBeUndefined();
  });

  it("skips non-medication entries in a bundle page", async () => {
    const chart = await loadChart(
      client({
        pages: {
          MedicationRequest: [bundle([lisinopril, { resourceType: "OperationOutcome", id: "oo" }])],
        },
      }),
    );
    expect(chart.medications).toHaveLength(1);
  });
});
