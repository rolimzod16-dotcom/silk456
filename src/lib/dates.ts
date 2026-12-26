import type { Departure } from "@/lib/tours";

const LOCALES: Record<string, string> = { en: "en-GB", de: "de-DE", ru: "ru-RU" };

/** "20–30 May 2027", "25 Jun–2 Jul 2027": the shared month and year are written once. */
export function formatRange(d: Pick<Departure, "start" | "end">, locale: string) {
  const fmt = new Intl.DateTimeFormat(LOCALES[locale] ?? locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const date = (day: string) => new Date(`${day}T00:00:00Z`);
  // Browsers and Node put different spaces around the dash, which would break hydration.
  return (d.end ? fmt.formatRange(date(d.start), date(d.end)) : fmt.format(date(d.start))).replace(/[\u2009\u202f\u00a0]/g, " ").replace(" – ", "–");
}
