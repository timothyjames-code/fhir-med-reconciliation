import { authorize, ready } from "fhirclient/browser";
import { loadChart, type FhirPatientClient } from "./chart";
import { clearRxNavCache } from "./rxnav";
import type { ChartData } from "./types";
import { authorizeParams, isAllowedSandboxIss } from "./smart";

let launchStarted = false;
let chartPromise: Promise<ChartData> | null = null;

export function beginLaunch(search: string): Promise<void> {
  if (launchStarted) return Promise.resolve();
  const params = authorizeParams(search);
  if (!isAllowedSandboxIss(params.iss)) {
    return Promise.reject(
      new Error("This build only launches against https://launch.smarthealthit.org FHIR base URLs."),
    );
  }
  launchStarted = true;
  return Promise.resolve(
    authorize({
      clientId: params.clientId,
      scope: params.scope,
      redirectUri: params.redirectUri,
      iss: params.iss,
    }),
  )
    .then(() => undefined)
    .catch((error: unknown) => {
      launchStarted = false;
      throw error;
    });
}

export function loadLaunchedChart(): Promise<ChartData> {
  if (!chartPromise) {
    chartPromise = ready()
      .then((client) => {
        const reader: FhirPatientClient = {
          patient: {
            read: () => client.patient.read(),
            request: (url, options) => client.patient.request(url, options),
          },
          request: (url) => client.request(url),
        };
        return loadChart(reader);
      })
      .catch((error: unknown) => {
        chartPromise = null;
        throw error;
      });
  }
  return chartPromise;
}

export function returnHome(): void {
  chartPromise = null;
  launchStarted = false;
  clearRxNavCache();
  sessionStorage.clear();
  window.location.assign("/");
}
