"use client";

import { useEffect, useState } from "react";
import { CalendarDays, ClipboardList, MessageCircle, Users } from "lucide-react";
import type { BookingLead } from "@/lib/leads";
import type { Report } from "@/lib/visits";
import { upcomingDepartures, type Tour } from "@/lib/tours";
import { formatRange } from "@/lib/dates";
import { Kpi, Panel } from "@/components/admin/analytics-panel";

export function OverviewPanel({ bookings, tours, onOpen }: { bookings: BookingLead[]; tours: Tour[]; onOpen: (tab: "bookings" | "dates") => void }) {
  const [week, setWeek] = useState<Report | null>(null);

  useEffect(() => {
    fetch("/api/admin/analytics?period=week", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => setWeek(data?.report ?? null))
      .catch(() => {});
  }, []);

  const departures = upcomingDepartures(tours.filter((tour) => tour.published !== false));
  const fresh = bookings.filter((b) => b.status === "new");
  const latest = [...bookings].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);

  return (
    <section>
      <h1 className="font-display text-4xl font-semibold">Обзор</h1>
      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Kpi icon={ClipboardList} tone="bg-[#fdf0e2] text-[#b4530f]" label="Новые заявки" value={String(fresh.length)} />
        <Kpi icon={Users} tone="bg-[#e3effc] text-[#1d4f91]" label="Посетители за 7 дней" value={week ? String(week.visitors) : "…"} />
        <Kpi icon={MessageCircle} tone="bg-[#e6f3e4] text-[#1f7a3a]" label="WhatsApp за 7 дней" value={week ? String(week.whatsapp) : "…"} />
        <Kpi icon={CalendarDays} tone="bg-[#efe8fb] text-[#5a3696]" label="Ближайшие выезды" value={String(departures.length)} />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel title="Последние заявки">
          {latest.length === 0 && <p className="text-sm text-[#0b1a33]/60">Заявок пока нет.</p>}
          <ul className="divide-y divide-[#0b1a33]/10 text-sm">
            {latest.map((b) => (
              <li key={b.id} className="flex justify-between gap-3 py-2">
                <span>
                  <b>{b.name}</b> · {b.tourTitle}
                </span>
                <span className="shrink-0 text-[#0b1a33]/60">{new Date(b.createdAt).toLocaleDateString("ru-RU")}</span>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => onOpen("bookings")} className="mt-3 text-sm font-semibold text-[#c2500e] hover:underline">
            Все заявки
          </button>
        </Panel>
        <Panel title="Ближайшие выезды">
          {departures.length === 0 && <p className="text-sm text-[#0b1a33]/60">Дат пока нет.</p>}
          <ul className="divide-y divide-[#0b1a33]/10 text-sm">
            {departures.slice(0, 5).map(({ tour, departure }) => (
              <li key={`${tour.slug}-${departure.start}`} className="flex justify-between gap-3 py-2">
                <b>{tour.title}</b>
                <span className="shrink-0">{formatRange(departure, "ru")}</span>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => onOpen("dates")} className="mt-3 text-sm font-semibold text-[#c2500e] hover:underline">
            Все даты и цены
          </button>
        </Panel>
      </div>
    </section>
  );
}
