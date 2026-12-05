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
