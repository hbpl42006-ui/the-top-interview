/** The newsroom works in India, so the admin always shows and reads Indian time, wherever the server is. */
const ZONE = "Asia/Kolkata";
const IST = "+05:30";

export function istTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", { timeZone: ZONE, hour: "numeric", minute: "2-digit" });
}

export function istDateTime(iso: string): string {
  return `${new Date(iso).toLocaleDateString("en-IN", { timeZone: ZONE, day: "numeric", month: "short", year: "numeric" })}, ${istTime(iso)}`;
}

/** Today in India as YYYY-MM-DD. */
export function istToday(offsetDays = 0): string {
  return new Date(Date.now() + offsetDays * 86400000).toLocaleDateString("en-CA", { timeZone: ZONE });
}

/** Midnight in India for a YYYY-MM-DD date. */
export function istDayStart(date: string): string {
  return new Date(`${date}T00:00:00${IST}`).toISOString();
}

/** For <input type="datetime-local">. */
export function toLocalInput(iso: string): string {
  return new Date(iso).toLocaleString("sv-SE", { timeZone: ZONE }).slice(0, 16).replace(" ", "T");
}

export function fromLocalInput(value: string): string | null {
  const date = new Date(`${value}:00${IST}`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}
