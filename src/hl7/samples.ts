function pv1(admit: string, discharge?: string): string {
  const fields = Array.from({ length: 45 }, () => "");
  fields[0] = "1";
  fields[1] = "I";
  fields[2] = "EDUWARD^101^A";
  fields[6] = "1234^Demo^Dana";
  fields[43] = admit;
  if (discharge) fields[44] = discharge;
  return `PV1|${fields.join("|")}`;
}

const note = "NTE|1||SYNTHETIC educational message. Not a real patient.";

export const SAMPLE_ADT_A01 = [
  "MSH|^~\\&|EDUAPP|EDULAB|RECVAPP|RECVFAC|20260301120000||ADT^A01^ADT_A01|MSG00001|P|2.5.1",
  "EVN|A01|20260301120000",
  "PID|1||EDU-10001^^^EDUDEMO^MR||Sample^Alex^Q||19800412|F",
  pv1("20260301120000"),
  note,
].join("\n");

export const SAMPLE_ADT_A03 = [
  "MSH|^~\\&|EDUAPP|EDULAB|RECVAPP|RECVFAC|20260302150000||ADT^A03^ADT_A03|MSG00003|P|2.5.1",
  "EVN|A03|20260302150000",
  "PID|1||EDU-10001^^^EDUDEMO^MR||Sample^Alex^Q||19800412|F",
  pv1("20260301120000", "20260302150000"),
  note,
].join("\n");

export const SAMPLE_RDE_O11 = [
  "MSH|^~\\&|EDUPHARM|EDULAB|RECVAPP|RECVFAC|20260301123000||RDE^O11^RDE_O11|MSG00011|P|2.5.1",
  "PID|1||EDU-10001^^^EDUDEMO^MR||Sample^Alex^Q||19800412|F",
  pv1("20260301120000"),
  "ORC|NW|EDU-ORD-1001",
  "RXE||314076^lisinopril 10 MG Oral Tablet^RXNORM|10||mg||Take 1 tablet \\F\\ by mouth",
  "RXR|PO^Oral^HL70162",
  note,
].join("\n");

export const SAMPLES = [
  { id: "adt-a01", label: "ADT^A01 admit", message: SAMPLE_ADT_A01 },
  { id: "adt-a03", label: "ADT^A03 discharge", message: SAMPLE_ADT_A03 },
  { id: "rde-o11", label: "RDE^O11 pharmacy order", message: SAMPLE_RDE_O11 },
] as const;
