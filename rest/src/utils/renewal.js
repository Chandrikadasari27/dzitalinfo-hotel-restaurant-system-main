export const GRACE_DAYS = 7;
export const REMINDER_DAYS = 30;
export const ADMIN_CONTACT = "8019726260"; // change to your admin/support number

// returns { state: "none" | "ok" | "reminder" | "grace" | "blocked", daysLeft, expiredDays, graceLeft }
export function getRenewalStatus(company) {
  const raw = company?.date_of_renewal;
  if (!raw || String(raw).startsWith("0000")) return { state: "none" };

  const [y, m, d] = String(raw).slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return { state: "none" };

  const due = new Date(y, m - 1, d);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const diff = Math.round((due - today) / 86400000); // days until due date

  if (diff > REMINDER_DAYS) return { state: "ok", daysLeft: diff };
  if (diff >= 0) return { state: "reminder", daysLeft: diff };

  const expiredDays = -diff;
  if (expiredDays <= GRACE_DAYS) {
    return { state: "grace", expiredDays, graceLeft: GRACE_DAYS - expiredDays };
  }
  return { state: "blocked", expiredDays };
}