# Medication reconciliation

Educational SMART on FHIR app. It launches against the public [SMART Health IT sandbox](https://launch.smarthealthit.org/), then shows the selected patient's name, birth date, administrative gender, and the medication list returned for that patient.

This is an educational tool. It is not clinical advice, and it is not a substitute for a pharmacist or prescriber. It does not check doses, interactions, duplicate therapy, renal function, or whether a medication list is complete. Do not use it to start, stop, or change a medicine.

![Home page. The notice says this is not clinical advice, and the launch uses a SMART sandbox session.](docs/screenshots/home.png)

![Medication table after a sandbox launch. Synthetic names only. Rows say "Not formatted yet" where a sig still has to be built from structured dose and timing.](docs/screenshots/chart.png)

Patients and medications in the sandbox are synthetic. Do not type real patient information into the sandbox or into this app. The app is not connected to a hospital EHR.

## Why this exists

An EHR stores medications as [FHIR](https://hl7.org/fhir/R4/) resources. [SMART App Launch](https://hl7.org/fhir/smart-app-launch/) is the OAuth flow an outside app uses to ask that EHR for access in the context of one patient. Epic and Cerner both document SMART on FHIR for that kind of launch. This project runs the same shape of launch against a free public sandbox, not against those systems. Nothing here is registered as a production SMART client.

Stage 1 only reads data. It does not reconcile a list. Later stages are planned below and are not built.

## What stage 1 shows

After a launch, the page reads:

- `Patient`: name (official name when the resource has one), birth date, administrative gender, and id
- `MedicationRequest` and, when the search succeeds, `MedicationStatement`

Each medication row shows the drug name, an RxNorm code when the coding system is the RxNorm URI or the RxNorm OID, the FHIR status, the authored date, the dosage text, and which resource it came from. Requests are listed first, then statements, in the order the server returned them.

The dosage column shows `dosageInstruction.text` when any instruction has text. Many sandbox medications have no text. They have a structured dose and timing instead. Turning that into a sig is intentionally unfinished. Those rows say "Not formatted yet". See [LEARNING.md](LEARNING.md).

The page says when a search fails, when a search is cut off, and when nothing was returned. A failed `MedicationStatement` search does not hide `MedicationRequest` results. If both searches fail, the page shows an error instead of an empty list.

## What this does not do

- It does not normalize names through RxNav, and it does not flag duplicate therapy.
- It does not read creatinine or eGFR, and it does not check doses.
- It does not offer a reconciliation view (continue, stop, or change).
- It does not write to the FHIR server. The scopes are read and search only.
- It does not show `asNeededBoolean`.
- A contained `Medication` (`reference: "#..."`) is read from the same resource. A relative `Medication/{id}` reference is loaded with one search so the name and RxNorm code can be filled in. If that search fails, the page says so and leaves the reference visible. An absolute URL on another host is not fetched.
- It passes only the first `dosageInstruction` to the sig function. Every `dosageInstruction.text` on that resource is still shown.
- It loads at most 10 pages of each search. The page says when it stops early.
- It has no accounts, no backend, and no refresh token. The access token stays in this tab's `sessionStorage`.

## Tech

React, TypeScript, and Vite. SMART launch uses [`fhirclient`](https://docs.smarthealthit.org/client-js/) (the SMART on FHIR JavaScript client), imported from `fhirclient/browser`. FHIR version is R4.

Vite is the app shell because the launch is a browser redirect. `fhirclient` runs in the page, the sandbox redirects back to this origin, and there is no API server in this stage. The same React and Vite setup is what the earlier medication-lookup front end used. Next.js would add a server this stage does not need.

## Data source

The FHIR server is the SMART Health IT sandbox at `launch.smarthealthit.org`. Patients there are synthetic. The sandbox does not validate `client_id`. This app sends `fhir-med-reconciliation`. That id is not a secret and it is not a registration you can reuse with another EHR.

The launch button uses a patient-standalone session URL:

`https://launch.smarthealthit.org/v/r4/sim/{id}/fhir`

`{id}` is the same base64url JSON array the launcher puts in that path. This build encodes launch type `patient-standalone`, a public client, and a blank patient, so the sandbox shows a patient picker. The code is in `sandboxSimId` in `src/smart.ts`.

The shorter address `https://launch.smarthealthit.org/v/r4/fhir` has no session in it. A standalone authorize call against it comes back as `invalid_request` ("Invalid launch options"). Use it only when the launcher also supplies a `launch` parameter, which is what Provider EHR Launch and Patient Portal Launch do.

This build refuses any FHIR base URL whose host is not `launch.smarthealthit.org` or whose path does not end in `/fhir`. The access token is only sent to that host.

## Run locally

Requires Node.js 20 or newer.

```bash
npm install
npm run dev
```

Open `http://localhost:5173`. The dev server uses that port and will not pick another one.

Checks:

```bash
npm test
npm run type-check
npm run lint
npm run build
```

Tests use mocked FHIR resources. They do not call the sandbox. GitHub Actions runs the same four commands on Node 22.

## SMART launch, in plain words

SMART launch is how the app gets permission to read one patient's FHIR data.

1. You click **Launch SMART sandbox**. The page calls `authorize` from `fhirclient` with the sandbox FHIR base URL (`iss`), the client id, the scopes below, and a redirect path of `/app`.
2. The browser goes to the sandbox authorization page. The scope includes `launch/patient`, so the sandbox asks you to pick a patient.
3. You pick a synthetic patient and accept. The sandbox redirects the browser to `http://localhost:5173/app` with a short authorization code.
4. This page calls `ready`. `fhirclient` exchanges the code for an access token and stores the session in `sessionStorage`. There is no backend and no password stored by this app.
5. The page reads the patient in context, then searches `MedicationRequest` and `MedicationStatement`. `fhirclient` adds the patient search parameter from the server's capability statement.

Scopes requested:

```text
launch/patient patient/Patient.rs patient/Medication.rs patient/MedicationRequest.rs patient/MedicationStatement.rs
```

`.rs` is the SMART v2 scope for read and search. `Medication.rs` is there so a `Medication/{id}` reference can be read. The app does not request write, `offline_access`, or user identity.

**Choose another patient** clears this origin's `sessionStorage` and returns to the home page.

### Using the launcher site

[launch.smarthealthit.org](https://launch.smarthealthit.org/) can start the same sandbox in more than one way.

- **From this app (standalone).** Leave the FHIR base URL at the default and click launch. The sandbox asks you to pick a patient. You can paste a different Server's FHIR Base URL from the launcher instead.
- **Standalone launch types on the launcher.** Patient Standalone Launch and Provider Standalone Launch do not open this app. They show a **Server's FHIR Base URL**. Copy it into the box on the home page. Choose FHIR R4. That replaces the default session.
- **EHR launch types on the launcher.** For Provider EHR Launch or Patient Portal Launch, set the app launch URL to `http://localhost:5173/launch`, choose FHIR R4, and leave the patient blank if you want the picker. The launcher opens this app with `iss` and `launch` query parameters. `fhirclient` reads `launch` from that URL. The `iss` still has to be on `launch.smarthealthit.org`.

The token is for that browser tab. Refreshing `/app` reuses it until the tab's session storage is cleared or the token expires. This app does not request a refresh token, so an expired token means launching again.

## Current status

Stage 1 is the SMART launch and the medication list described above. `formatSig` in `src/format-sig.ts` is a stub, with skipped tests, so that piece can be written by hand. The screen does not depend on it for dosage text.

## Roadmap

These are not started.

- **Stage 2 (planned).** RxNorm normalization through RxNav, and duplicate-therapy flags.
- **Stage 3 (planned).** Renal-function flags that read eGFR or creatinine from Observation, and a reconciliation view.
- **Stage 4 (planned).** Deploy to Vercel.

## Layout

```text
src/launch.ts        SMART authorize and ready
src/smart.ts         sandbox URL, client id, scopes
src/chart.ts         load Patient and the two medication searches
src/parse.ts         map FHIR JSON onto the rows the page renders
src/format-sig.ts    unfinished sig formatter
src/display.ts       dates and the dosage fallback
src/HomePage.tsx     launch form
src/LaunchPage.tsx   redirect into the sandbox
src/ChartPage.tsx    demographics and medication table
```
