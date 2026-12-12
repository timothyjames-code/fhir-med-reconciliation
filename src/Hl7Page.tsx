import { useEffect, useMemo, useState } from "react";
import type { Encoding } from "./hl7/encoding";
import { buildAck } from "./hl7/ack";
import { fieldName } from "./hl7/fields";
import { mapHl7, medicationRequestToRow } from "./hl7/map";
import { fieldPresent, fieldText, parseHl7, type Hl7Field, type Hl7Message } from "./hl7/parse";
import { SAMPLES } from "./hl7/samples";
import { messageCode, validateHl7 } from "./hl7/validate";
import { Layout } from "./Layout";
import { normalizeRow, sessionRxNav, type Normalization } from "./rxnav";
import type { MedicationRow } from "./types";

function FieldBranch({ name, fieldNode, encoding }: { name: string; fieldNode: Hl7Field; encoding: Encoding }) {
  const simple =
    fieldNode.repetitions.length === 1 &&
    fieldNode.repetitions[0]?.length === 1 &&
    fieldNode.repetitions[0]?.[0]?.subcomponents.length === 1;
  const label = fieldName(name, fieldNode.index);
  if (simple) {
    return (
      <li>
        <span className="code">
          {name}-{fieldNode.index}
        </span>{" "}
        {label}: {fieldNode.repetitions[0]?.[0]?.subcomponents[0]}
      </li>
    );
  }
  return (
    <li>
      <span className="code">
        {name}-{fieldNode.index}
      </span>{" "}
      {label}: {fieldText(fieldNode, encoding)}
      <ul>
        {fieldNode.repetitions.map((repetition, repetitionIndex) => (
          <li key={`${fieldNode.index}-${repetitionIndex}`}>
            Repetition {repetitionIndex + 1}
            <ul>
              {repetition.map((component, componentIndex) => (
                <li key={`${fieldNode.index}-${repetitionIndex}-${componentIndex}`}>
                  Component {componentIndex + 1}: {component.subcomponents.join(encoding.subcomponent)}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </li>
  );
}

function SegmentTree({ message }: { message: Hl7Message }) {
  return (
    <ul className="hl7-tree">
      {message.segments.map((item, index) => (
        <li key={`${item.name}-${index}`}>
          <strong>{item.name}</strong>
          <ul>
            {item.fields.filter((fieldNode) => fieldPresent(fieldNode)).map((fieldNode) => (
              <FieldBranch key={`${item.name}-${fieldNode.index}`} name={item.name} fieldNode={fieldNode} encoding={message.encoding} />
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

function defaultNormalize(row: MedicationRow): Promise<Normalization> {
  return normalizeRow(row, sessionRxNav);
}

export function Hl7Page({ normalize = defaultNormalize }: { normalize?: (row: MedicationRow) => Promise<Normalization> }) {
  const [text, setText] = useState(SAMPLES[0].message);
  const [normalization, setNormalization] = useState<Normalization | null>(null);
  const [normalizing, setNormalizing] = useState(false);

  const parsed = useMemo(() => parseHl7(text), [text]);
  const issues = useMemo(() => (parsed.message ? validateHl7(parsed.message) : []), [parsed.message]);
  const mapped = useMemo(() => (parsed.message ? mapHl7(parsed.message) : null), [parsed.message]);
  const ack = useMemo(() => {
    const ackIssues = parsed.message
      ? issues
      : [{ path: "MSH", message: parsed.error ?? "The message could not be parsed." }];
    return buildAck(parsed.message, ackIssues);
  }, [issues, parsed.error, parsed.message]);
  const dischargePending =
    parsed.message !== null && messageCode(parsed.message).trigger === "A03" && mapped?.encounter?.status !== "finished";

  function choose(message: string) {
    setText(message);
    setNormalization(null);
  }

  useEffect(() => {
    if (!mapped?.medicationRequest) {
      setNormalizing(false);
      setNormalization(null);
      return undefined;
    }
    let active = true;
    setNormalizing(true);
    void normalize(medicationRequestToRow(mapped.medicationRequest, "hl7-order"))
      .then((result) => {
        if (active) setNormalization(result);
      })
      .finally(() => {
        if (active) setNormalizing(false);
      });
    return () => {
      active = false;
    };
  }, [mapped, normalize]);

  return (
    <Layout>
      <section className="panel">
        <h2>HL7 v2 demo</h2>
        <p>
          Educational parser for a few version 2.5.1 messages. It is not a production interface engine,
          and it does not speak MLLP. The samples are synthetic. Do not paste a real patient message.
        </p>
        <div className="actions">
          {SAMPLES.map((sample) => (
            <button key={sample.id} type="button" className="secondary" onClick={() => choose(sample.message)}>
              {sample.label}
            </button>
          ))}
        </div>
        <label className="field" htmlFor="hl7-message">
          <span>HL7 message</span>
          <textarea id="hl7-message" rows={12} spellCheck={false} value={text} onChange={(event) => choose(event.target.value)} />
        </label>
      </section>
      <div className="hl7-grid">
        <section className="panel" aria-labelledby="hl7-tree-heading">
          <h2 id="hl7-tree-heading">Segments</h2>
          {parsed.error ? <p className="warning" role="alert">{parsed.error}</p> : null}
          {parsed.message ? <SegmentTree message={parsed.message} /> : null}
        </section>
        <section className="panel" aria-labelledby="hl7-check-heading">
          <h2 id="hl7-check-heading">Checks and FHIR shape</h2>
          <h3>Missing fields</h3>
          {issues.length === 0 && parsed.message ? <p>No missing required fields for this demo.</p> : null}
          {issues.length > 0 ? (
            <ul>
              {issues.map((issue) => (
                <li key={issue.path}>{issue.message}</li>
              ))}
            </ul>
          ) : null}
          {dischargePending ? (
            <p className="pending">
              Discharge mapping is not finished. ADT^A03 should set Encounter.status to finished and
              period.end from PV1-45. See LEARNING.md.
            </p>
          ) : null}
          <h3>Mapped FHIR</h3>
          <pre className="hl7-output">{mapped ? JSON.stringify(mapped, null, 2) : ""}</pre>
          {mapped?.medicationRequest ? (
            <div>
              {normalizing ? <p className="status">Looking up RxNorm…</p> : null}
              {normalization?.status === "normalized" ? (
                <p>
                  RxNorm: {normalization.rxNormName} ({normalization.rxcui})
                </p>
              ) : null}
              {normalization?.status === "not-normalized" ? (
                <p>Not normalized. {normalization.reason} That is not a finding that the order is safe.</p>
              ) : null}
            </div>
          ) : null}
          <h3>ACK</h3>
          <pre className="hl7-output">{ack.replaceAll("\r", "\n")}</pre>
        </section>
      </div>
    </Layout>
  );
}
