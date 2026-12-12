import { describe, expect, it } from "vitest";
import {
  authorizeParams,
  DEFAULT_ISS,
  isAllowedSandboxIss,
  sandboxSimId,
  SCOPE,
  urlForOrigin,
} from "./smart";

describe("sandbox FHIR base URL", () => {
  it("builds a patient-standalone session with no patient preselected", () => {
    const decoded = JSON.parse(atob(sandboxSimId().replace(/-/g, "+").replace(/_/g, "/"))) as unknown[];
    expect(sandboxSimId()).toBe("WzMsIiIsIiIsIkFVVE8iLDAsMCwwLCIiLCIiLCIiLCIiLCIiLCIiLCIiLDAsMSwiIl0");
    expect(decoded[0]).toBe(3);
    expect(decoded[1]).toBe("");
    expect(DEFAULT_ISS).toBe(
      `https://launch.smarthealthit.org/v/r4/sim/${sandboxSimId()}/fhir`,
    );
    expect(isAllowedSandboxIss(DEFAULT_ISS)).toBe(true);
  });

  it("accepts the public R4 server and a launcher sim URL", () => {
    expect(isAllowedSandboxIss("https://launch.smarthealthit.org/v/r4/fhir")).toBe(true);
    expect(isAllowedSandboxIss("https://launch.smarthealthit.org/v/r4/fhir/")).toBe(true);
    expect(isAllowedSandboxIss("https://launch.smarthealthit.org/v/r4/sim/abc/fhir")).toBe(true);
  });

  it("rejects other hosts, insecure URLs, and non-FHIR paths", () => {
    expect(isAllowedSandboxIss("http://launch.smarthealthit.org/v/r4/fhir")).toBe(false);
    expect(isAllowedSandboxIss("https://example.com/fhir")).toBe(false);
    expect(isAllowedSandboxIss("https://launch.smarthealthit.org.evil.com/fhir")).toBe(false);
    expect(isAllowedSandboxIss("https://evil.com/launch.smarthealthit.org/fhir")).toBe(false);
    expect(isAllowedSandboxIss("https://launch.smarthealthit.org/v/r4/auth/authorize")).toBe(false);
    expect(isAllowedSandboxIss("https://user:pass@launch.smarthealthit.org/v/r4/fhir")).toBe(false);
    expect(isAllowedSandboxIss("not a url")).toBe(false);
    expect(isAllowedSandboxIss("")).toBe(false);
  });
});

describe("authorizeParams", () => {
  it("uses the patient-standalone session when the page has no iss", () => {
    expect(authorizeParams("")).toMatchObject({
      iss: DEFAULT_ISS,
      redirectUri: new URL("/app", window.location.origin).href,
      clientId: "fhir-med-reconciliation",
    });
    expect(authorizeParams("").scope).toBe(SCOPE);
    expect(SCOPE).toContain("launch/patient");
    expect(SCOPE).toContain("patient/Medication.rs");
    expect(SCOPE).not.toContain("write");
  });

  it("builds redirect and launch URLs on the caller origin", () => {
    expect(authorizeParams("", "https://meds.vercel.app").redirectUri).toBe(
      "https://meds.vercel.app/app",
    );
    expect(authorizeParams("", "http://localhost:5173").redirectUri).toBe("http://localhost:5173/app");
    expect(urlForOrigin("/launch", "https://meds.vercel.app")).toBe("https://meds.vercel.app/launch");
    expect(urlForOrigin("/hl7", "https://meds.vercel.app")).toBe("https://meds.vercel.app/hl7");
  });

  it("keeps an iss passed on the query string", () => {
    const iss = "https://launch.smarthealthit.org/v/r4/sim/session/fhir";
    expect(authorizeParams(`?iss=${encodeURIComponent(iss)}&launch=abc`).iss).toBe(iss);
  });
});
