const ACTIVE_STATUSES = new Set(["active", "on-hold"]);

/**
 * MedicationRequest and MedicationStatement share `active` and `on-hold`.
 * On-hold is still an ordered therapy that was paused, so it stays in the
 * review. Stopped, completed, cancelled, entered-in-error, draft, intended,
 * not-taken, unknown, and a missing status do not.
 */
export function countsAsActive(status: string | null): boolean {
  if (!status) return false;
  return ACTIVE_STATUSES.has(status.trim().toLowerCase());
}
