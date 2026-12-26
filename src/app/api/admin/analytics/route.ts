import { NextResponse } from "next/server";
import { denyUnlessAdmin } from "@/lib/admin-guard";
import { getFreshContent } from "@/lib/content";
import { addDays, buildReport, demoVisits, listVisits, localDay } from "@/lib/visits";

const isDay = (value: string | null): value is string => !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
const PERIODS: Record<string, number> = { day: 1, week: 7, month: 30, year: 365 };

/** ?period=day|week|month|year, or ?from=YYYY-MM-DD&to=YYYY-MM-DD; &demo=1 shows sample numbers. */
export async function GET(req: Request) {
  const denied = await denyUnlessAdmin();
  if (denied) return denied;
  const query = new URL(req.url).searchParams;
  const today = localDay(Date.now());
  let to = isDay(query.get("to")) ? query.get("to")! : today;
  let from = isDay(query.get("from")) ? query.get("from")! : addDays(to, 1 - (PERIODS[query.get("period") ?? ""] ?? 30));
  if (from > to) [from, to] = [to, from];
  if (from < addDays(to, -730)) from = addDays(to, -730);

  try {
    const demo = query.get("demo") === "1";
    const { tours } = await getFreshContent();
    const visits = demo ? demoVisits(from, to, tours.map((tour) => tour.slug)) : await listVisits(from, to);
    const report = buildReport(visits, from, to);
    const titles = new Map(tours.map((tour) => [tour.slug, tour.title]));
    report.tours = report.tours.map((item) => ({ ...item, name: titles.get(item.name) ?? item.name }));
    report.recent = report.recent.map((visit) => ({ ...visit, tours: visit.tours.map((slug) => titles.get(slug) ?? slug) }));
    return NextResponse.json({ ok: true, from, to, demo, report }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[analytics] report failed", error);
    return NextResponse.json({ ok: false, error: "Не удалось открыть статистику. Попробуйте ещё раз." }, { status: 500 });
  }
}
