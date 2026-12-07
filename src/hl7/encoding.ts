export interface Encoding {
  field: string;
  component: string;
  repetition: string;
  escape: string;
  subcomponent: string;
}

export const DEFAULT_ENCODING: Encoding = {
  field: "|",
  component: "^",
  repetition: "~",
  escape: "\\",
  subcomponent: "&",
};

export function encodingFromMsh(fieldSeparator: string, encodingCharacters: string): Encoding {
  return {
    field: fieldSeparator || "|",
    component: encodingCharacters[0] || "^",
    repetition: encodingCharacters[1] || "~",
    escape: encodingCharacters[2] || "\\",
    subcomponent: encodingCharacters[3] || "&",
  };
}

export function unescapeValue(value: string, encoding: Encoding): string {
  const esc = encoding.escape;
  if (!esc || !value.includes(esc)) return value;
  let out = "";
  for (let index = 0; index < value.length; index += 1) {
    if (value[index] !== esc) {
      out += value[index];
      continue;
    }
    const end = value.indexOf(esc, index + 1);
    if (end === -1) {
      out += value.slice(index);
      break;
    }
    const code = value.slice(index + 1, end);
    const replacements: Record<string, string> = {
      F: encoding.field,
      S: encoding.component,
      T: encoding.subcomponent,
      R: encoding.repetition,
      E: encoding.escape,
    };
    out += replacements[code] ?? value.slice(index, end + 1);
    index = end;
  }
  return out;
}

export function escapeValue(value: string, encoding: Encoding): string {
  const esc = encoding.escape || "\\";
  const replacements: [string, string][] = [
    [esc, `${esc}E${esc}`],
    [encoding.field, `${esc}F${esc}`],
    [encoding.component, `${esc}S${esc}`],
    [encoding.repetition, `${esc}R${esc}`],
    [encoding.subcomponent, `${esc}T${esc}`],
  ];
  let out = value;
  for (const [raw, escaped] of replacements) {
    if (!raw) continue;
    out = out.split(raw).join(escaped);
  }
  return out;
}

/** HL7 TS (YYYYMMDD[HH[MM[SS]]]) to a FHIR date or dateTime. No timezone is added. */
export function hl7Timestamp(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  const digits = value.trim();
  if (!/^\d{8}(\d{2}(\d{2}(\d{2})?)?)?$/.test(digits)) return undefined;
  const date = `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;
  if (digits.length === 8) return date;
  const hour = digits.slice(8, 10);
  const minute = digits.length >= 12 ? digits.slice(10, 12) : "00";
  if (digits.length <= 12) return `${date}T${hour}:${minute}`;
  return `${date}T${hour}:${minute}:${digits.slice(12, 14)}`;
}

export function formatHl7Timestamp(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return [
    date.getUTCFullYear(),
    pad(date.getUTCMonth() + 1),
    pad(date.getUTCDate()),
    pad(date.getUTCHours()),
    pad(date.getUTCMinutes()),
    pad(date.getUTCSeconds()),
  ].join("");
}
