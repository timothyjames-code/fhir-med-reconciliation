import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Hl7Page } from "./Hl7Page";
import type { Normalization } from "./rxnav";
import type { MedicationRow } from "./types";

const normalized: Normalization = {
  status: "normalized",
  rxcui: "314076",
  rxNormName: "lisinopril 10 MG Oral Tablet",
  tty: "SCD",
  match: "code",
  ingredients: [{ rxcui: "29046", name: "lisinopril", tty: "IN" }],
  classes: [{ classId: "CV800", name: "ACE INHIBITORS" }],
  reason: null,
};

describe("Hl7Page", () => {
  it("shows the admit sample as a segment tree, FHIR JSON, and an AA ack", () => {
    const { container } = render(<Hl7Page normalize={() => Promise.resolve(normalized)} />);
    expect(screen.getByRole("heading", { name: "HL7 v2 demo" })).toBeInTheDocument();
    expect(screen.getByText(/not a production interface engine/i)).toBeInTheDocument();
    expect(screen.getByText(/Patient Identifier List/)).toBeInTheDocument();
    expect(container).toHaveTextContent("EDU-10001");
    expect(screen.getByText("No missing required fields for this demo.")).toBeInTheDocument();
    expect(container).toHaveTextContent('"family": "Sample"');
    expect(container).toHaveTextContent("MSA|AA|MSG00001");
  });

  it("lists a missing PID-3 and returns an AE ack", () => {
    const { container } = render(<Hl7Page normalize={() => Promise.resolve(normalized)} />);
    fireEvent.change(screen.getByLabelText("HL7 message"), {
      target: {
        value: "MSH|^~\\&|EDUAPP|EDULAB|RECVAPP|RECVFAC|20260301120000||ADT^A01|MSG9|P|2.5.1\nPID|1||",
      },
    });
    expect(screen.getByText("PID-3 Patient Identifier List is missing.")).toBeInTheDocument();
    expect(container).toHaveTextContent("MSA|AE|MSG9");
  });

  it("shows the pharmacy order and the RxNorm lookup result", async () => {
    const user = userEvent.setup();
    const calls: MedicationRow[] = [];
    const { container } = render(
      <Hl7Page
        normalize={(row) => {
          calls.push(row);
          return Promise.resolve(normalized);
        }}
      />,
    );
    await user.click(screen.getByRole("button", { name: "RDE^O11 pharmacy order" }));
    expect(await screen.findByText("RxNorm: lisinopril 10 MG Oral Tablet (314076)")).toBeInTheDocument();
    expect(calls[0]?.rxNormCode).toBe("314076");
    expect(container).toHaveTextContent("Take 1 tablet | by mouth");
  });

  it("shows the discharge timestamp in the tree and says the mapping is not finished", async () => {
    const user = userEvent.setup();
    const { container } = render(<Hl7Page normalize={() => Promise.resolve(normalized)} />);
    await user.click(screen.getByRole("button", { name: "ADT^A03 discharge" }));
    expect(await screen.findByText(/Discharge Date\/Time/)).toBeInTheDocument();
    expect(container).toHaveTextContent("20260302150000");
    expect(screen.getByText(/Discharge mapping is not finished/)).toBeInTheDocument();
  });
});
