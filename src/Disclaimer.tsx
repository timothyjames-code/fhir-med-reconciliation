export function Disclaimer() {
  return (
    <aside className="disclaimer" aria-label="Limits of this tool">
      <strong>Educational tool, not clinical advice.</strong>
      <p>
        This does not check doses, interactions, duplicates, or whether a list is complete. Do not use
        it to start, stop, or change a medicine.
      </p>
      <p>
        Sandbox only. Patients and medications shown after launch are synthetic data from the SMART
        Health IT sandbox. Do not enter real patient information. This app is not connected to a real
        EHR.
      </p>
    </aside>
  );
}
