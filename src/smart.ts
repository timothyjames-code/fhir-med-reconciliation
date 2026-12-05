export const SANDBOX_HOST = "launch.smarthealthit.org";

const LAUNCH_TYPES = [
  "provider-ehr",
  "patient-portal",
  "provider-standalone",
  "patient-standalone",
  "backend-service",
] as const;

const PKCE_MODES = ["none", "auto", "always"] as const;

function base64UrlEncode(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

/**
 * The launcher identifies a sandbox session by a base64url JSON array in the
 * FHIR base URL: `/v/r4/sim/{id}/fhir`. A blank patient makes that session
 * show a patient picker. The bare `/v/r4/fhir` URL has no session and the
 * sandbox rejects a standalone authorize call against it.
 */
export function sandboxSimId(): string {
  const payload = [
    LAUNCH_TYPES.indexOf("patient-standalone"),
    "",
    "",
    "AUTO",
    0,
    0,
    0,
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    0,
    PKCE_MODES.indexOf("auto"),
    "",
  ];
  return base64UrlEncode(JSON.stringify(payload));
}

export const DEFAULT_ISS = `https://${SANDBOX_HOST}/v/r4/sim/${sandboxSimId()}/fhir`;

export const CLIENT_ID = "fhir-med-reconciliation";

export const SCOPE = [
  "launch/patient",
  "patient/Patient.rs",
  "patient/Medication.rs",
  "patient/MedicationRequest.rs",
  "patient/MedicationStatement.rs",
].join(" ");

export const REDIRECT_PATH = "/app";

export interface AuthorizeRequest {
  clientId: string;
  scope: string;
  redirectUri: string;
  iss: string;
}

export function sandboxIssFromSearch(search: string): string {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const iss = params.get("iss")?.trim();
  return iss || DEFAULT_ISS;
}

export function isAllowedSandboxIss(iss: string): boolean {
  try {
    const url = new URL(iss);
    if (url.protocol !== "https:") return false;
    if (url.username || url.password) return false;
    if (url.hostname !== SANDBOX_HOST) return false;
    return /\/fhir\/?$/.test(url.pathname);
  } catch {
    return false;
  }
}

export function authorizeParams(search: string): AuthorizeRequest {
  return {
    clientId: CLIENT_ID,
    scope: SCOPE,
    redirectUri: REDIRECT_PATH,
    iss: sandboxIssFromSearch(search),
  };
}
