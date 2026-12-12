import { escapeValue, formatHl7Timestamp } from "./encoding";
import { componentValue, field, segment, type Hl7Message } from "./parse";
import { messageCode, type ValidationIssue } from "./validate";

function mshValue(message: Hl7Message | null, index: number, component = 1): string {
  if (!message) return "";
  return componentValue(field(segment(message, "MSH"), index), component, 1, message.encoding);
}

export function buildAck(message: Hl7Message | null, issues: ValidationIssue[], now = new Date()): string {
  const encoding = message?.encoding;
  const fieldSep = encoding?.field || "|";
  const componentSep = encoding?.component || "^";
  const escape = (value: string) => (encoding ? escapeValue(value, encoding) : value);
  const code = issues.length === 0 && message ? "AA" : "AE";
  const controlId = mshValue(message, 10);
  const trigger = message ? messageCode(message).trigger : "";
  const version = mshValue(message, 12) || "2.5.1";
  const processing = mshValue(message, 11) || "P";
  const ackType = trigger ? `ACK${componentSep}${trigger}` : "ACK";
  const text = issues.map((issue) => issue.message).join("; ");
  const msh = [
    "MSH",
    encoding ? `${encoding.component}${encoding.repetition}${encoding.escape}${encoding.subcomponent}` : "^~\\&",
    escape(mshValue(message, 5) || "EDUDEMO"),
    escape(mshValue(message, 6) || "EDUDEMO"),
    escape(mshValue(message, 3) || "UNKNOWN"),
    escape(mshValue(message, 4) || "UNKNOWN"),
    formatHl7Timestamp(now),
    "",
    ackType,
    escape(controlId ? `ACK${controlId}` : "ACK1"),
    escape(processing),
    escape(version),
  ].join(fieldSep);
  const msa = ["MSA", code, escape(controlId), escape(text)].join(fieldSep);
  return `${msh}\r${msa}`;
}
