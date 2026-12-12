import { describe, expect, it } from "vitest";
import { buildAck } from "./ack";
import { parseHl7 } from "./parse";
import { SAMPLE_ADT_A01 } from "./samples";
import { validateHl7 } from "./validate";

const now = new Date("2026-03-02T18:30:00Z");

describe("buildAck", () => {
  it("returns MSA AA and swaps the sender and receiver when the message passes this demo's checks", () => {
    const parsed = parseHl7(SAMPLE_ADT_A01);
    const ack = buildAck(parsed.message, validateHl7(parsed.message!), now);
    const lines = ack.split("\r");
    expect(lines[0]).toContain("|RECVAPP|RECVFAC|EDUAPP|EDULAB|");
    expect(lines[0]).toContain("|ACK^A01|ACKMSG00001|P|2.5.1");
    expect(lines[0]).toContain("|20260302183000|");
    expect(lines[1]).toBe("MSA|AA|MSG00001|");
  });

  it("returns MSA AE and names the missing field", () => {
    const parsed = parseHl7(
      "MSH|^~\\&|EDUAPP|EDULAB|RECVAPP|RECVFAC|20260301120000||ADT^A01|MSG9|P|2.5.1\nPID|1||",
    );
    const issues = validateHl7(parsed.message!);
    expect(issues.map((issue) => issue.path)).toContain("PID-3");
    const ack = buildAck(parsed.message, issues, now);
    expect(ack.split("\r")[1]).toContain("MSA|AE|MSG9|");
    expect(ack).toContain("PID-3 Patient Identifier List is missing.");
  });

  it("returns AE when the text is not an HL7 message", () => {
    const ack = buildAck(null, [{ path: "MSH", message: "The message must start with an MSH segment." }], now);
    expect(ack).toContain("MSA|AE||The message must start with an MSH segment.");
  });
});
