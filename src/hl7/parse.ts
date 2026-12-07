import { DEFAULT_ENCODING, encodingFromMsh, unescapeValue, type Encoding } from "./encoding";

export interface Hl7Component {
  subcomponents: string[];
}

export interface Hl7Field {
  index: number;
  repetitions: Hl7Component[][];
}

export interface Hl7Segment {
  name: string;
  fields: Hl7Field[];
}

export interface Hl7Message {
  encoding: Encoding;
  segments: Hl7Segment[];
}

export interface ParseResult {
  message: Hl7Message | null;
  error: string | null;
}

function splitBy(value: string, separator: string): string[] {
  if (!separator) return [value];
  return value.split(separator);
}

function componentFromRaw(raw: string, encoding: Encoding): Hl7Component {
  const subcomponents = splitBy(raw, encoding.subcomponent).map((part) => unescapeValue(part, encoding));
  return { subcomponents };
}

function fieldFromRaw(raw: string, index: number, encoding: Encoding, literal: boolean): Hl7Field {
  if (literal) {
    return { index, repetitions: [[{ subcomponents: [raw] }]] };
  }
  const repetitions = splitBy(raw, encoding.repetition).map((repetition) =>
    splitBy(repetition, encoding.component).map((component) => componentFromRaw(component, encoding)),
  );
  return { index, repetitions };
}

function parseMsh(line: string): { segment: Hl7Segment; encoding: Encoding } | null {
  if (line.length < 4 || !line.startsWith("MSH")) return null;
  const field = line[3] ?? "|";
  const pieces = line.split(field);
  const encoding = encodingFromMsh(field, pieces[1] ?? "");
  const fields: Hl7Field[] = [
    fieldFromRaw(field, 1, encoding, true),
    fieldFromRaw(pieces[1] ?? "", 2, encoding, true),
  ];
  for (let index = 2; index < pieces.length; index += 1) {
    fields.push(fieldFromRaw(pieces[index] ?? "", index + 1, encoding, false));
  }
  return { segment: { name: "MSH", fields }, encoding };
}

function parseSegment(line: string, encoding: Encoding): Hl7Segment {
  const pieces = line.split(encoding.field);
  const name = pieces[0] ?? "";
  const fields: Hl7Field[] = [];
  for (let index = 1; index < pieces.length; index += 1) {
    fields.push(fieldFromRaw(pieces[index] ?? "", index, encoding, false));
  }
  return { name, fields };
}

export function parseHl7(input: string): ParseResult {
  const lines = input
    .split(/\r\n|\r|\n/)
    .map((line) => line.trimEnd())
    .filter((line) => line.trim().length > 0);
  if (lines.length === 0) return { message: null, error: "Paste a message or pick a sample." };
  const first = lines[0] ?? "";
  const msh = parseMsh(first);
  if (!msh) return { message: null, error: "The message must start with an MSH segment." };
  const segments = [msh.segment];
  for (const line of lines.slice(1)) {
    segments.push(parseSegment(line, msh.encoding));
  }
  return { message: { encoding: msh.encoding, segments }, error: null };
}

export function segment(message: Hl7Message, name: string): Hl7Segment | undefined {
  return message.segments.find((item) => item.name === name);
}

export function field(segmentNode: Hl7Segment | undefined, index: number): Hl7Field | undefined {
  return segmentNode?.fields.find((item) => item.index === index);
}

export function componentValue(
  fieldNode: Hl7Field | undefined,
  componentIndex = 1,
  repetitionIndex = 1,
  encoding: Encoding = DEFAULT_ENCODING,
): string {
  const repetition = fieldNode?.repetitions[repetitionIndex - 1];
  const component = repetition?.[componentIndex - 1];
  if (!component) return "";
  return component.subcomponents.join(encoding.subcomponent);
}

export function fieldPresent(fieldNode: Hl7Field | undefined): boolean {
  if (!fieldNode) return false;
  return fieldNode.repetitions.some((repetition) =>
    repetition.some((component) => component.subcomponents.some((part) => part.trim().length > 0)),
  );
}

export function fieldText(fieldNode: Hl7Field | undefined, encoding: Encoding): string {
  if (!fieldNode) return "";
  return fieldNode.repetitions
    .map((repetition) =>
      repetition
        .map((component) => component.subcomponents.join(encoding.subcomponent))
        .join(encoding.component),
    )
    .join(encoding.repetition);
}
