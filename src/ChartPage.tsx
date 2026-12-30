import { useEffect, useState } from "react";
import { dosageDisplay, displayDate } from "./display";
import { errorMessage } from "./errors";
import { FlagsPanel } from "./FlagsPanel";
import { Layout } from "./Layout";
import { loadLaunchedChart, returnHome } from "./launch";
import { buildReview } from "./review";
import { normalizeMedications, sessionRxNav, type ReviewedRow } from "./rxnav";
import type { ChartData, MedicationRow } from "./types";
import { countsAsActive } from "./active-status";

interface ReadyChart extends Omit<ChartData, "medications"> {
  medications: ReviewedRow[];
}

type ChartState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; chart: ReadyChart };

function displayValue(value: string | null): string {
  return value ?? "None";
}

function normalizationText(row: ReviewedRow): string {
  const normalization = row.normalization;
  if (
    normalization.status !== "normalized" ||
    !normalization.rxNormName ||
    !normalization.rxcui
  ) {
    return "Not normalized";
  }
  const matched =
    normalization.match === "name"
      ? "Matched by name. "
      : "From the code on the resource. ";
  return `${matched}${normalization.rxNormName} (${normalization.rxcui})`;
}

function MedicationTable({ rows }: { rows: ReviewedRow[] }) {
  const activeRows = rows.filter((row) => countsAsActive(row.status));
  const otherRows = rows.filter((row) => !countsAsActive(row.status));
  const sortedRows = [...activeRows, ...otherRows];
  return (
    <div className="table-wrap">
      <table>
        <caption className="sr-only">
          Medications returned by the sandbox
        </caption>
        <thead>
          <tr>
            <th scope="col">Medication</th>
            <th scope="col">RxNorm code</th>
            <th scope="col">RxNorm name</th>
            <th scope="col">Status</th>
            <th scope="col">Authored</th>
            <th scope="col">Dosage</th>
            <th scope="col">Source</th>
          </tr>
        </thead>
        <tbody>
          {sortedRows.map((row) => {
            const dosage = dosageDisplay(row.dosage, row.dosageTexts);

            return (
              <tr key={row.id}>
                <td>{row.name}</td>
                <td className="code">{displayValue(row.rxNormCode)}</td>
                <td>
                  {normalizationText(row)}
                  {row.normalization.status === "normalized" &&
                  row.normalization.ingredients.length > 0 ? (
                    <span className="rxnorm-detail">
                      Ingredients:{" "}
                      {row.normalization.ingredients
                        .map((item) => item.name)
                        .join("; ")}
                    </span>
                  ) : null}
                </td>
                <td>{displayValue(row.status)}</td>
                <td>{displayDate(row.authoredOn)}</td>
                <td
                  className={dosage.pending ? "pending" : undefined}
                  title={
                    dosage.pending
                      ? "Structured dose or timing is present, and the sig formatter is not finished."
                      : undefined
                  }
                >
                  {dosage.text}
                </td>
                <td>{row.source}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function ChartPage({
  load = loadLaunchedChart,
  normalize = (rows: MedicationRow[]) =>
    normalizeMedications(rows, sessionRxNav),
}: {
  load?: () => Promise<ChartData>;
  normalize?: (rows: MedicationRow[]) => Promise<ReviewedRow[]>;
}) {
  const [state, setState] = useState<ChartState>({ kind: "loading" });

  useEffect(() => {
    let active = true;
    load()
      .then(async (chart) => {
        const medications = await normalize(chart.medications);
        if (active)
          setState({ kind: "ready", chart: { ...chart, medications } });
      })
      .catch((caught: unknown) => {
        if (active) setState({ kind: "error", message: errorMessage(caught) });
      });
    return () => {
      active = false;
    };
  }, [load, normalize]);

  return (
    <Layout>
      {state.kind === "loading" ? (
        <section className="panel">
          <p className="status" role="status">
            Loading the patient, medications, and RxNorm names…
          </p>
        </section>
      ) : null}

      {state.kind === "error" ? (
        <section className="panel">
          <h2>The chart did not load</h2>
          <p className="warning" role="alert">
            {state.message}
          </p>
          <p>
            <a className="button secondary" href="/">
              Back to launch
            </a>
          </p>
        </section>
      ) : null}

      {state.kind === "ready" ? (
        <>
          <section className="panel" aria-labelledby="patient-heading">
            <h2 id="patient-heading">{state.chart.patient.name}</h2>
            <dl className="identity">
              <dt>Birth date</dt>
              <dd>{displayDate(state.chart.patient.birthDate)}</dd>
              <dt>Gender</dt>
              <dd>{displayValue(state.chart.patient.gender)}</dd>
              <dt>Patient id</dt>
              <dd className="code">{displayValue(state.chart.patient.id)}</dd>
            </dl>
            <p className="hint">
              Gender is the FHIR administrative gender on the Patient resource.
            </p>
          </section>
          <section className="panel" aria-labelledby="meds-heading">
            <h2 id="meds-heading">Medications</h2>
            <p className="hint">
              MedicationRequest rows are listed first, then MedicationStatement,
              in the order the sandbox returned them. This is not a reconciled
              list. As-needed flags are not shown. At most 10 pages of each
              search are loaded.
            </p>
            {state.chart.notices.map((notice) => (
              <p
                key={notice.id}
                className={notice.tone === "warning" ? "warning" : "note"}
                role={notice.tone === "warning" ? "alert" : "status"}
              >
                {notice.text}
              </p>
            ))}
            {state.chart.medications.length === 0 ? (
              <p className="empty">
                No MedicationRequest or MedicationStatement resources are shown
                for this patient.
              </p>
            ) : (
              <>
                <FlagsPanel review={buildReview(state.chart.medications)} />
                <MedicationTable rows={state.chart.medications} />
              </>
            )}
            <p className="actions">
              <button type="button" className="secondary" onClick={returnHome}>
                Choose another patient
              </button>
            </p>
          </section>
        </>
      ) : null}
    </Layout>
  );
}
