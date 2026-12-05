import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ChartPage } from "./ChartPage";
import { HomePage } from "./HomePage";
import { LaunchPage } from "./LaunchPage";
import { DEFAULT_ISS } from "./smart";
import type { ChartData } from "./types";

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

describe("ChartPage", () => {
  it("shows a loading state", () => {
    render(<ChartPage load={() => new Promise(() => {})} />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading the patient and medications");
  });

  it("shows an error state", async () => {
    render(<ChartPage load={() => Promise.reject(new Error("token expired"))} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("token expired");
    expect(screen.getByRole("link", { name: "Back to launch" })).toHaveAttribute("href", "/");
  });

  it("shows an empty medication list", async () => {
    const empty: ChartData = { ...chart, medications: [], notices: [] };
    render(<ChartPage load={() => Promise.resolve(empty)} />);
    expect(await screen.findByRole("heading", { name: "Alex Sample" })).toBeInTheDocument();
    expect(screen.getByText(/No MedicationRequest or MedicationStatement resources are shown/)).toBeInTheDocument();
  });

  it("shows demographics and medication fields from a parsed chart", async () => {
    render(<ChartPage load={() => Promise.resolve(chart)} />);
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
  });
});
