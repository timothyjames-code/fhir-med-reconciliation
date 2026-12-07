import type { ReactNode } from "react";
import { Disclaimer } from "./Disclaimer";

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="wrap">
      <header className="site-header">
        <p className="kicker">Educational SMART on FHIR app</p>
        <h1>Medication reconciliation</h1>
        <p className="subtitle">
          Stage 2 looks up RxNorm and shows duplicate-therapy review prompts. It does not reconcile a
          list.
        </p>
        <nav className="nav" aria-label="App">
          <a href="/" aria-current={window.location.pathname === "/" ? "page" : undefined}>
            Medication list
          </a>
          <a href="/hl7" aria-current={window.location.pathname === "/hl7" ? "page" : undefined}>
            HL7 v2 Demo
          </a>
        </nav>
      </header>
      <main>
        <Disclaimer />
        {children}
      </main>
      <footer className="footer">
        <a href="https://launch.smarthealthit.org/" target="_blank" rel="noreferrer">
          SMART Health IT launcher
        </a>
        <span> · FHIR R4 · synthetic data</span>
      </footer>
    </div>
  );
}
