export type PlannerView = "today" | "tomorrow" | "week" | "month";
export function validDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^(?:19|20|21)\d{2}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T12:00:00Z");
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value;
}
export function addDays(day: string, amount: number) {
  const date = new Date(day + "T12:00:00Z"); date.setUTCDate(date.getUTCDate() + amount); return date.toISOString().slice(0, 10);
}
export function dateInZone(now: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  return ["year", "month", "day"].map(type => parts.find(part => part.type === type)!.value).join("-");
}
export function viewRange(view: PlannerView, anchor: string) {
  if (view === "today" || view === "tomorrow") { const from = addDays(anchor, view === "tomorrow" ? 1 : 0); return { from, to: from }; }
  if (view === "week") { const weekday = new Date(anchor + "T12:00:00Z").getUTCDay(); const from = addDays(anchor, -((weekday + 6) % 7)); return { from, to: addDays(from, 6) }; }
  const from = anchor.slice(0, 7) + "-01";
  const date = new Date(from + "T12:00:00Z"); date.setUTCMonth(date.getUTCMonth() + 1);
  return { from, to: addDays(date.toISOString().slice(0, 10), -1) };
}
export function moveAnchor(view: PlannerView, anchor: string, direction: number) {
  if (view !== "month") return addDays(anchor, direction * (view === "week" ? 7 : 1));
  const date = new Date(anchor.slice(0, 7) + "-01T12:00:00Z"); date.setUTCMonth(date.getUTCMonth() + direction); return date.toISOString().slice(0, 10);
}
export function dayLabel(day: string, options: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric" }) {
  return new Intl.DateTimeFormat(undefined, { ...options, timeZone: "UTC" }).format(new Date(day + "T12:00:00Z"));
}
export function dayDistance(from: string, to: string) {
  return Math.round((Date.parse(to + "T12:00:00Z") - Date.parse(from + "T12:00:00Z")) / 86400000);
}
