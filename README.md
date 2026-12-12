# Medication reconciliation

Educational SMART on FHIR app. It launches against the public [SMART Health IT sandbox](https://launch.smarthealthit.org/), then shows the selected patient's name, birth date, administrative gender, and the medication list returned for that patient.

This is an educational tool. It is not clinical advice, and it is not a substitute for a pharmacist or prescriber. It does not check doses, interactions, renal function, or whether a medication list is complete. Stage 2 can show a review prompt when normalized active medications share a VA class. A prompt is not a conclusion that a medication should be stopped. No prompt is not a finding that the list is safe. Do not use it to start, stop, or change a medicine.

![Home page. The notice says this is not clinical advice, and the launch uses a SMART sandbox session.](docs/screenshots/home.png)

![VA class review prompts after a sandbox launch for a synthetic patient. Same-ingredient grouping is still unfinished.](docs/screenshots/review.png)

Patients and medications in the sandbox are synthetic. Do not type real patient information into the sandbox or into this app. The app is not connected to a hospital EHR.

## Why this exists

An EHR stores medications as [FHIR](https://hl7.org/fhir/R4/) resources. [SMART App Launch](https://hl7.org/fhir/smart-app-launch/) is the OAuth flow an outside app uses to ask that EHR for access in the context of one patient. Epic and Cerner both document SMART on FHIR for that kind of launch. This project runs the same shape of launch against a free public sandbox, not against those systems. Nothing here is registered as a production SMART client.

Stage 1 reads the sandbox list. Stage 2 adds RxNorm normalization and VA-class review prompts. It does not reconcile a list. Later stages are planned below and are not built.

## What stage 1 shows

After a launch, the page reads:

- `Patient`: name (official name when the resource has one), birth date, administrative gender, and id
- `MedicationRequest` and, when the search succeeds, `MedicationStatement`

Each medication row shows the drug name, an RxNorm code when the coding system is the RxNorm URI or the RxNorm OID, the FHIR status, the authored date, the dosage text, and which resource it came from. Requests are listed first, then statements, in the order the server returned them.

The dosage column shows `dosageInstruction.text` when any instruction has text. Many sandbox medications have no text. They have a structured dose and timing instead. Turning that into a sig is intentionally unfinished. Those rows say "Not formatted yet". See [LEARNING.md](LEARNING.md).

The page says when a search fails, when a search is cut off, and when nothing was returned. A failed `MedicationStatement` search does not hide `MedicationRequest` results. If both searches fail, the page shows an error instead of an empty list.

## RxNorm and review prompts

After the FHIR list loads, the browser calls the public NIH RxNav API for each row. There is no app server in this path. On 5 Dec 2026 those endpoints responded HTTP 200 and sent `Access-Control-Allow-Origin: *`, so the page calls them directly. A serverless proxy is not used. Stage 4, when it happens, can keep these browser calls as long as RxNav still sends that header.

Lookups are cached in memory for the tab. Choosing another patient reloads the page and drops the cache. A failed lookup is remembered for the tab too, so a down endpoint is not retried for the same URL. The row is marked **Not normalized**. It is left out of the checks. That is not a mark that the row is safe.

For each row:

1. If the FHIR coding has an all-digit RxNorm code, that RxCUI is used. `GET /REST/rxcui/{rxcui}/properties.json` must return a name. An unknown code is not normalized. The app does not then guess from the display name, because a wrong name match would attach the wrong ingredient.
2. Otherwise the display name is sent to `GET /REST/approximateTerm.json?term={name}&maxEntries=5`. The candidate with the best rank is used. A reference that never resolved (`Medication/{id}` or "No medication on this resource") is not sent.
3. Ingredients come from `GET /REST/rxcui/{rxcui}/related.json?tty=IN`. `tty=MIN` is also requested. A MIN is kept only when that response lists exactly one. A single ingredient often comes back related to every combination product that contains it. Those MINs are not ingredients of the row, so a list longer than one is dropped.
4. Therapeutic class is the VA class from `GET /REST/rxclass/class/byRxcui.json?rxcui={rxcui}&relaSource=VA&rela=has_VAClass`. ATC and MED-RT also responded. ATC on a component RxCUI included combination classes (for example a thiazide tagged as a renin-inhibitor class). MED-RT returned diseases and chemicals, which is not the duplicate-therapy class this page is using. VA `has_VAClass` is the class that is shown. Duplicate class ids are collapsed. `has_VAClass_extended` is not requested.

This product uses publicly available data courtesy of the U.S. National Library of Medicine (NLM), National Institutes of Health, Department of Health and Human Services; NLM is not responsible for the product and does not endorse or recommend this or any other product.

NLM's RxNorm terms also say it is not NLM's intention to provide specific medical advice, and that a qualified physician should be consulted for medical advice.

### Which rows are checked

`active` and `on-hold` are checked, from either MedicationRequest or MedicationStatement. On-hold is still an ordered therapy that was paused. Stopped, completed, cancelled, entered-in-error, draft, intended, not-taken, unknown, and a missing status are not checked.

### What a prompt means

- **Same VA class.** Two or more checked rows whose RxClass VA classes share a `classId`. The panel names the class and the rows. A component RxCUI can still carry more than one VA class, including a combination class. Each shared id is shown. The page does not drop classes to make the list quieter.
- **Same ingredient.** Not finished. `sameIngredientGroups` in `src/ingredient-groups.ts` returns `null`, and the panel says the review is not finished. See [LEARNING.md](LEARNING.md). An empty result is not shown, because that would read as "no overlap."

`formatSig` is still unfinished from stage 1.

## What this does not do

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

Tests use mocked FHIR resources and mocked RxNav responses. They do not call the sandbox or RxNav. GitHub Actions runs the same four commands on Node 22.

## SMART launch, in plain words

SMART launch is how the app gets permission to read one patient's FHIR data.

1. You click **Launch SMART sandbox**. The page calls `authorize` from `fhirclient` with the sandbox FHIR base URL (`iss`), the client id, the scopes below, and a redirect URI of `{origin}/app`. The origin is the host the page was opened on: `http://localhost:5173` in dev, or `https://<app>.vercel.app` on Vercel.
2. The browser goes to the sandbox authorization page. The scope includes `launch/patient`, so the sandbox asks you to pick a patient.
3. You pick a synthetic patient and accept. The sandbox redirects the browser to that same `/app` URL with a short authorization code.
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
- **EHR launch types on the launcher.** For Provider EHR Launch or Patient Portal Launch, set the app launch URL to this site's `/launch` path. The home page shows that URL for the origin you have open (`http://localhost:5173/launch` on the dev server). Choose FHIR R4, and leave the patient blank if you want the picker. The launcher opens this app with `iss` and `launch` query parameters. `fhirclient` reads `launch` from that URL. The `iss` still has to be on `launch.smarthealthit.org`.

The token is for that browser tab. Refreshing `/app` reuses it until the tab's session storage is cleared or the token expires. This app does not request a refresh token, so an expired token means launching again.

## HL7 v2 demo

Hospitals still move a lot of registration and pharmacy traffic as HL7 version 2 messages. A message is a set of segments (MSH, PID, PV1, ORC, RXE, RXR) separated by a carriage return. Fields are separated by `|`, components by `^`, repetitions by `~`, and a few characters are written as escapes such as `\F\` for a literal `|`. FHIR is the newer resource model. An interface engine (Mirth is one commercial example) is what usually receives v2, checks it, and maps it. This page is not that engine. It does not open a port, it does not speak MLLP, and it is not a claim of production interface work.

![HL7 v2 demo with a synthetic ADT^A01 message.](docs/screenshots/hl7.png)

Open **HL7 v2 Demo** in the header, or go to `/hl7`. Pick a synthetic sample or paste one. The page shows the segment tree with field names for the segments it knows, a short list of missing fields this demo treats as required (MSH-9, MSH-10, MSH-12, PID-3, plus PV1-2 for ADT and ORC-1 and RXE-2 for RDE^O11), the mapped FHIR-shaped JSON, and an ACK. AA means those checks passed. AE means at least one was missing. The samples are labeled synthetic. Do not paste a real patient message.

The mapping is a teaching sketch, not a full v2-to-FHIR implementation guide:

- PID-3, PID-5, PID-7, and PID-8 become a Patient identifier, name, birth date, and gender.
- PV1-2 becomes an Encounter class for three codes only: `I` inpatient, `O` ambulatory, `E` emergency. Anything else is copied through as the raw code. PV1-44 becomes `period.start`. Status for an admit is `in-progress`.
- ADT^A03 should set status `finished` and `period.end` from PV1-45. That function is unfinished. See [LEARNING.md](LEARNING.md).
- RDE^O11 RXE-2 and RXR-1 become a MedicationRequest. If the give code says RXNORM, the same RxNav lookup used on the medication list runs for that code or, when there is no code, for the drug name.

![Synthetic RDE^O11 mapped to FHIR, with the RxNorm name from the give code.](docs/screenshots/hl7-order.png)

## Current status

Stage 1 is the SMART launch and the medication list. `formatSig` is still a stub.

Stage 2 is RxNorm normalization and VA-class review prompts. Same-ingredient grouping is still a stub (`sameIngredientGroups`).

The HL7 v2 page is an educational demo on this branch. `applyDischarge` is still a stub. The renal-function stage below is still planned and is not this demo.

## Roadmap

- **Stage 3 (planned).** Renal-function flags that read eGFR or creatinine from Observation, and a reconciliation view.
- **Stage 4 (planned).** Deploy the static Vite build to Vercel. `vercel.json` rewrites client routes such as `/app`, `/launch`, and `/hl7` to `index.html`, and SMART redirect and launch URLs follow the page origin. RxNav is called from the browser today. A deploy can keep that only while RxNav sends `Access-Control-Allow-Origin`. If that header goes away, a small serverless proxy would be the place to add it.

## Layout

```text
src/launch.ts        SMART authorize and ready
src/smart.ts         sandbox URL, client id, scopes
src/chart.ts         load Patient and the two medication searches
src/parse.ts         map FHIR JSON onto the rows the page renders
src/format-sig.ts    unfinished sig formatter
src/rxnav.ts         RxNav client, cache, and normalization
src/class-duplicates.ts  shared VA class groups
src/ingredient-groups.ts unfinished same-ingredient groups
src/review.ts        panel model
src/FlagsPanel.tsx   review prompts
src/display.ts       dates and the dosage fallback
src/HomePage.tsx     launch form
src/LaunchPage.tsx   redirect into the sandbox
src/ChartPage.tsx    demographics and medication table
src/hl7/             educational v2 parser, mapper, ACK, and samples
src/Hl7Page.tsx      HL7 v2 demo page
```
