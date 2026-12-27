/** Maintenance notice dates use India Standard Time. */
export const MAINTENANCE_NOTICE_START = Date.parse("2026-12-27T00:00:00+05:30");
export const MAINTENANCE_NOTICE_END = Date.parse("2027-01-01T12:00:00+05:30");

export function maintenanceNoticeLive(now: number): boolean {
  return now >= MAINTENANCE_NOTICE_START && now < MAINTENANCE_NOTICE_END;
}
