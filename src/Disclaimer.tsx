export function Disclaimer() {
  return (
    <aside className="disclaimer" aria-label="Limits of this tool">
      <strong>Educational tool, not clinical advice.</strong>
      <p>
        This does not check doses, interactions, or whether a list is complete. Review prompts are not
        a conclusion that a medication should be stopped. No prompt is not a finding that the list is
        safe. Do not use it to start, stop, or change a medicine.
      </p>
      <p>
        Sandbox only. Patients and medications shown after launch are synthetic data from the SMART
        Health IT sandbox. Do not enter real patient information. This app is not connected to a real
        EHR.
      </p>
    </aside>
  );
}
