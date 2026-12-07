import { describe, expect, it } from "vitest";
import { hl7Timestamp } from "./encoding";
import { fieldName } from "./fields";
import { componentValue, field, parseHl7, segment } from "./parse";
import { SAMPLE_ADT_A03, SAMPLE_RDE_O11 } from "./samples";

describe("parseHl7", () => {
  it("splits segments on CR or LF, and fields, components, and repetitions", () => {
    const text = [
      "MSH|^~\\&|EDUAPP|EDULAB|RECV|RFAC|20260301120000||ADT^A01|MSG1|P|2.5.1",
      "PID|1||EDU-10001^^^EDUDEMO^MR~ALT-9^^^OTHER^MR||Sample^Alex^Q",
    ].join("\r\n");
    const parsed = parseHl7(text);
    expect(parsed.error).toBeNull();
    const pid = segment(parsed.message!, "PID");
    const identifier = field(pid, 3);
    expect(identifier?.repetitions).toHaveLength(2);
    expect(componentValue(identifier, 1, 1)).toBe("EDU-10001");
    expect(componentValue(identifier, 4, 1)).toBe("EDUDEMO");
    expect(componentValue(identifier, 5, 2)).toBe("MR");
    expect(componentValue(field(pid, 5), 1)).toBe("Sample");
    expect(componentValue(field(pid, 5), 2)).toBe("Alex");
    expect(fieldName("PID", 3)).toBe("Patient Identifier List");
  });

  it("reads MSH-1 as the field separator and does not split encoding characters", () => {
    const parsed = parseHl7("MSH|^~\\&|EDUAPP|EDULAB|RECV|RFAC|20260301120000||ADT^A01|MSG1|P|2.5.1\nPID|1||X");
    const msh = segment(parsed.message!, "MSH");
    expect(componentValue(field(msh, 1))).toBe("|");
    expect(componentValue(field(msh, 2))).toBe("^~\\&");
    expect(componentValue(field(msh, 9), 1)).toBe("ADT");
    expect(componentValue(field(msh, 9), 2)).toBe("A01");
  });

  it("unescapes \\F\\ \\S\\ \\T\\ \\R\\ and \\E\\ after the field is split", () => {
    const parsed = parseHl7(
      "MSH|^~\\&|EDUAPP|EDU\\F\\LAB|RECV|RFAC|20260301120000||ADT^A01|MSG1|P|2.5.1\rPID|1||EDU\\S\\1\\T\\2\\R\\3\\E\\4",
    );
    const msh = segment(parsed.message!, "MSH");
    const pid = segment(parsed.message!, "PID");
    expect(componentValue(field(msh, 4))).toBe("EDU|LAB");
    expect(componentValue(field(pid, 3))).toBe("EDU^1&2~3\\4");
  });

  it("uses encoding characters from MSH-2", () => {
    const parsed = parseHl7("MSH|#~\\&|EDUAPP|EDULAB|RECV|RFAC|20260301120000||ADT#A01|MSG1|P|2.5.1\nPID|1||X||Sample#Alex");
    const pid = segment(parsed.message!, "PID");
    expect(componentValue(field(pid, 5), 1, 1, parsed.message!.encoding)).toBe("Sample");
    expect(componentValue(field(pid, 5), 2, 1, parsed.message!.encoding)).toBe("Alex");
  });

  it("rejects a message that does not start with MSH", () => {
    expect(parseHl7("PID|1||X").error).toMatch(/MSH/);
    expect(parseHl7("   \n").error).toMatch(/Paste/);
  });

  it("reads the discharge timestamp on the synthetic A03 sample", () => {
    const parsed = parseHl7(SAMPLE_ADT_A03);
    const pv1 = segment(parsed.message!, "PV1");
    expect(componentValue(field(pv1, 44))).toBe("20260301120000");
    expect(componentValue(field(pv1, 45))).toBe("20260302150000");
    expect(hl7Timestamp("20260302150000")).toBe("2026-03-02T15:00:00");
    expect(hl7Timestamp("19800412")).toBe("1980-04-12");
  });

  it("keeps an escaped field separator inside the pharmacy instruction", () => {
    const parsed = parseHl7(SAMPLE_RDE_O11);
    const rxe = segment(parsed.message!, "RXE");
    expect(componentValue(field(rxe, 7))).toBe("Take 1 tablet | by mouth");
    expect(componentValue(field(rxe, 2), 1)).toBe("314076");
  });
});
