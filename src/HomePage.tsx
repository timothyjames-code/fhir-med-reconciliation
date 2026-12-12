import { useState } from "react";
import { Layout } from "./Layout";
import { DEFAULT_ISS, LAUNCH_PATH, isAllowedSandboxIss, urlForOrigin } from "./smart";

export function HomePage() {
  const [iss, setIss] = useState(DEFAULT_ISS);
  const trimmed = iss.trim();
  const allowed = isAllowedSandboxIss(trimmed);
  const launchUrl = urlForOrigin(LAUNCH_PATH);

  function launch() {
    if (!allowed) return;
    const url = new URL(LAUNCH_PATH, window.location.origin);
    url.searchParams.set("iss", trimmed);
    window.location.assign(`${url.pathname}${url.search}`);
  }

  return (
    <Layout>
      <section className="panel">
        <h2>Launch a synthetic chart</h2>
        <p>
          This app has no patient list of its own. It asks the SMART Health IT sandbox for permission,
          then reads the Patient, MedicationRequest, and MedicationStatement resources for the patient
          you pick. The <a href="/hl7">HL7 v2 demo</a> is a separate educational parser. It is not a
          production interface engine.
        </p>
        <ol className="steps">
          <li>Click launch. The browser leaves this page and opens the sandbox.</li>
          <li>Pick any patient. The people in that list are synthetic.</li>
          <li>Accept the requested access. The sandbox sends the browser back to this app.</li>
        </ol>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            launch();
          }}
        >
          <label className="field" htmlFor="fhir-base-url">
            <span>FHIR base URL</span>
            <input
              id="fhir-base-url"
              name="iss"
              type="url"
              spellCheck={false}
              autoComplete="off"
              value={iss}
              onChange={(event) => setIss(event.target.value)}
            />
          </label>
          <p className="hint">
            The default is a patient-standalone sandbox session with no patient chosen yet, so the
            sandbox asks you to pick one. You can replace it with a Server&apos;s FHIR Base URL copied
            from the launcher. Only launch.smarthealthit.org addresses that end in /fhir are accepted.
            The shorter <code>https://launch.smarthealthit.org/v/r4/fhir</code> address has no session
            in it. A standalone launch against that address is rejected by the sandbox.
          </p>
          {trimmed && !allowed ? (
            <p className="field-error" role="alert">
              This build only launches against https://launch.smarthealthit.org FHIR base URLs.
            </p>
          ) : null}
          <div className="actions">
            <button type="submit" disabled={!allowed}>
              Launch SMART sandbox
            </button>
          </div>
        </form>
      </section>
      <section className="panel">
        <h2>Or start from the launcher</h2>
        <p>
          Patient Standalone Launch and Provider Standalone Launch on{" "}
          <a href="https://launch.smarthealthit.org/" target="_blank" rel="noreferrer">
            launch.smarthealthit.org
          </a>{" "}
          do not open this app. They show a FHIR base URL to paste into the box above.
        </p>
        <p>
          Provider EHR Launch and Patient Portal Launch do open this app. Choose FHIR R4, leave the
          patient blank if you want the picker, and set the app launch URL to{" "}
          <code>{launchUrl}</code>. The launcher adds <code>iss</code> and <code>launch</code> to
          that address.
        </p>
      </section>
    </Layout>
  );
}
