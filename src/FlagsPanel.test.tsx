import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FlagsPanel } from "./FlagsPanel";
import type { ReviewModel } from "./review";

const base: ReviewModel = {
  notNormalized: 0,
  activeCount: 2,
  classGroups: [],
  ingredientReview: { status: "none", groups: [] },
};

describe("FlagsPanel", () => {
  it("shows a shared VA class as a review prompt", () => {
    render(
      <FlagsPanel
        review={{
          ...base,
          notNormalized: 1,
          classGroups: [
            {
              classId: "CV800",
              className: "ACE INHIBITORS",
              medications: [
                { id: "a", name: "Enalapril 5 MG Oral Tablet", rxcui: "858646" },
                { id: "b", name: "Lisinopril 10 MG Oral Tablet", rxcui: "314076" },
              ],
            },
          ],
          ingredientReview: { status: "not-finished", groups: [] },
        }}
      />,
    );
    expect(screen.getByRole("heading", { name: /shared VA class CV800, ACE INHIBITORS/i })).toBeInTheDocument();
    expect(screen.getByText("Enalapril 5 MG Oral Tablet")).toBeInTheDocument();
    expect(screen.getByText("Lisinopril 10 MG Oral Tablet")).toBeInTheDocument();
    expect(screen.getByText(/not a conclusion that one of them should be stopped/i)).toBeInTheDocument();
    expect(screen.getByText(/1 medication was not normalized/i)).toBeInTheDocument();
    expect(screen.getByText(/Same-ingredient review is not finished/i)).toBeInTheDocument();
    expect(screen.getByText(/not a finding that the list is free of overlap/i)).toBeInTheDocument();
  });

  it("shows a shared ingredient when that check has a result", () => {
    render(
      <FlagsPanel
        review={{
          ...base,
          ingredientReview: {
            status: "groups",
            groups: [
              {
                ingredientRxcui: "29046",
                ingredientName: "lisinopril",
                tty: "IN",
                medications: [
                  { id: "a", name: "Lisinopril 10 MG Oral Tablet", rxcui: "314076" },
                  { id: "b", name: "Prinivil 10 MG Oral Tablet", rxcui: "104377" },
                ],
              },
            ],
          },
        }}
      />,
    );
    expect(screen.getByRole("heading", { name: /shared ingredient lisinopril/i })).toBeInTheDocument();
    expect(screen.getByText("Prinivil 10 MG Oral Tablet")).toBeInTheDocument();
    expect(screen.getByText(/not a conclusion that one of them is redundant/i)).toBeInTheDocument();
  });

  it("does not call an empty ingredient check a safety finding", () => {
    render(<FlagsPanel review={base} />);
    expect(screen.getByText(/No shared VA class/i)).toBeInTheDocument();
    expect(screen.getByText(/No ingredient RxCUI was found/i)).toBeInTheDocument();
    expect(screen.getAllByText(/not a finding that the list is free of overlap/i).length).toBeGreaterThan(0);
  });
});
