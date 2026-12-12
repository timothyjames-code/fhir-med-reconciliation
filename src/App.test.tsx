import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ChartPage } from "./ChartPage";
import { HomePage } from "./HomePage";
import { LaunchPage } from "./LaunchPage";
import { DEFAULT_ISS } from "./smart";
import type { Normalization, ReviewedRow } from "./rxnav";
import type { ChartData, MedicationRow } from "./types";

const chart: ChartData = {
  patient: {
    id: "example-patient",
    name: "Alex Sample",
    birthDate: "1980-04-12",
    gender: "female",
  },
  notices: [],
  medications: [
    {
      id: "MedicationRequest/req-1",
      source: "MedicationRequest",
      name: "Lisinopril 10 MG Oral Tablet",
      rxNormCode: "314076",
      status: "active",
      authoredOn: "2024-01-15T13:00:00Z",
      dosageTexts: ["Take 1 tablet by mouth once daily"],
      dosage: { text: "Take 1 tablet by mouth once daily" },
    },
    {
      id: "MedicationStatement/stmt-1",
      source: "MedicationStatement",
      name: "Acetaminophen",
      rxNormCode: null,
      status: "completed",
      authoredOn: null,
      dosageTexts: [],
      dosage: undefined,
    },
  ],
};

describe("HomePage", () => {
  it("states the educational limit and offers the sandbox launch", () => {
    render(<HomePage />);
    expect(screen.getByRole("complementary", { name: "Limits of this tool" })).toHaveTextContent(
      "Educational tool, not clinical advice.",
    );
    expect(screen.getByText(/synthetic data from the SMART Health IT sandbox/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Launch SMART sandbox" })).toBeEnabled();
    expect(screen.getByLabelText("FHIR base URL")).toHaveValue(DEFAULT_ISS);
    expect(screen.getByText(new URL("/launch", window.location.origin).href)).toBeInTheDocument();
  });

  it("disables launch for a FHIR base URL outside the sandbox", async () => {
    const user = userEvent.setup();
    render(<HomePage />);
    await user.clear(screen.getByLabelText("FHIR base URL"));
    await user.type(screen.getByLabelText("FHIR base URL"), "https://example.com/fhir");
    expect(screen.getByRole("button", { name: "Launch SMART sandbox" })).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent("launch.smarthealthit.org");
  });
});

describe("LaunchPage", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/launch?iss=https%3A%2F%2Flaunch.smarthealthit.org%2Fv%2Fr4%2Ffhir");
  });

  it("starts the sandbox redirect", async () => {
    const begin = vi.fn(() => new Promise<void>(() => {}));
    render(<LaunchPage begin={begin} />);
    expect(await screen.findByRole("status")).toHaveTextContent("Redirecting to the SMART sandbox");
    expect(begin).toHaveBeenCalledWith(window.location.search);
  });

  it("shows an error when launch is rejected", async () => {
    const begin = vi.fn(() => Promise.reject(new Error("sandbox refused the client")));
    render(<LaunchPage begin={begin} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("sandbox refused the client");
  });
});

function notNormalized(rows: MedicationRow[]): Promise<ReviewedRow[]> {
  const normalization: Normalization = {
    status: "not-normalized",
    rxcui: null,
    rxNormName: null,
    tty: null,
    match: null,
    ingredients: [],
    classes: [],
    reason: "Not checked in this test.",
  };
  return Promise.resolve(rows.map((row) => ({ ...row, normalization })));
}

describe("ChartPage", () => {
  it("shows a loading state", () => {
    render(<ChartPage load={() => new Promise(() => {})} />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading the patient, medications, and RxNorm names");
  });

  it("shows an error state", async () => {
    render(<ChartPage load={() => Promise.reject(new Error("token expired"))} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("token expired");
    expect(screen.getByRole("link", { name: "Back to launch" })).toHaveAttribute("href", "/");
  });

  it("shows an empty medication list", async () => {
    const empty: ChartData = { ...chart, medications: [], notices: [] };
    render(<ChartPage load={() => Promise.resolve(empty)} normalize={notNormalized} />);
    expect(await screen.findByRole("heading", { name: "Alex Sample" })).toBeInTheDocument();
    expect(screen.getByText(/No MedicationRequest or MedicationStatement resources are shown/)).toBeInTheDocument();
  });

  it("shows demographics and medication fields from a parsed chart", async () => {
    render(<ChartPage load={() => Promise.resolve(chart)} normalize={notNormalized} />);
    expect(await screen.findByRole("heading", { name: "Alex Sample" })).toBeInTheDocument();
    expect(screen.getByText("1980-04-12")).toBeInTheDocument();
    expect(screen.getByText("female")).toBeInTheDocument();
    expect(screen.getByText("example-patient")).toBeInTheDocument();
    expect(screen.getByText("Lisinopril 10 MG Oral Tablet")).toBeInTheDocument();
    expect(screen.getByText("314076")).toBeInTheDocument();
    expect(screen.getByText("active")).toBeInTheDocument();
    expect(screen.getByText("2024-01-15")).toBeInTheDocument();
    expect(screen.getByText("Take 1 tablet by mouth once daily")).toBeInTheDocument();
    expect(screen.getAllByText("MedicationRequest").length).toBeGreaterThan(0);
    expect(screen.getByText("Acetaminophen")).toBeInTheDocument();
    expect(screen.getByText("No dosage text")).toBeInTheDocument();
    expect(screen.getByText("Educational tool, not clinical advice.")).toBeInTheDocument();
    expect(screen.getAllByText("Not normalized").length).toBeGreaterThan(0);
  });

  it("shows a VA class review prompt for normalized active medications", async () => {
    render(
      <ChartPage
        load={() => Promise.resolve(chart)}
        normalize={(rows) =>
          Promise.resolve(
            rows.map((row) => ({
              ...row,
              status: "active",
              normalization: {
                status: "normalized" as const,
                rxcui: row.rxNormCode ?? "1",
                rxNormName: row.name,
                tty: "SCD",
                match: "code" as const,
                ingredients:
                  row.id === "MedicationRequest/req-1"
                    ? [{ rxcui: "29046", name: "lisinopril", tty: "IN" as const }]
                    : [{ rxcui: "5487", name: "hydrochlorothiazide", tty: "IN" as const }],
                classes: [{ classId: "CV800", name: "ACE INHIBITORS" }],
                reason: null,
              },
            })),
          )
        }
      />,
    );
    expect(await screen.findByRole("heading", { name: /shared VA class CV800/i })).toBeInTheDocument();
    expect(screen.getByText(/prompt to look at the list/i)).toBeInTheDocument();
    expect(screen.getAllByText("Lisinopril 10 MG Oral Tablet").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Acetaminophen").length).toBeGreaterThan(0);
  });
});
