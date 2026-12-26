"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Ban, CalendarDays, Check, ChevronDown } from "lucide-react";
import { WhatsAppIcon } from "@/components/site/whatsapp-button";
import { COUNTRIES, STYLES, tourMeta } from "@/lib/catalog";
import { useContent } from "@/lib/content-context";
import { formatRange } from "@/lib/dates";
import { useLocale } from "@/lib/locale";
import { departureYears, upcomingDepartures, type DepartureStatus } from "@/lib/tours";
import { useUiStore } from "@/lib/ui-store";
import { cn, isForeignPhoto } from "@/lib/utils";

const PRICES = [
  { id: "1", min: 0, max: 999, en: "Under $1,000", de: "Unter $1,000" },
  { id: "2", min: 1000, max: 1499, en: "$1,000–1,499", de: "$1,000–1,499" },
  { id: "3", min: 1500, max: 1999, en: "$1,500–1,999", de: "$1,500–1,999" },
  { id: "4", min: 2000, max: Infinity, en: "$2,000 and more", de: "Ab $2,000" },
];

const BADGE: Record<DepartureStatus, { icon: typeof Check; className: string }> = {
  guaranteed: { icon: Check, className: "bg-[#d5efd0] text-[#1d5a26]" },
  open: { icon: CalendarDays, className: "bg-[#fdeab9] text-[#7a3b06]" },
  closed: { icon: Ban, className: "bg-[#e3e1de] text-[#33363d]" },
};

const COLUMNS = "lg:grid lg:grid-cols-[2.2fr_1.15fr_0.75fr_1.3fr_12.5rem] lg:items-center";
const EMPTY = { month: "", country: "", style: "", level: "", price: "", guaranteed: false };

/** "Moderate – high-altitude overland travel" is filtered simply as "Moderate". */
const levelOf = (difficulty: string) => difficulty.split(/\s*[–—(,;/]|\s-\s/)[0].trim();

export function GroupDepartures() {
  const { tours, pages, settings } = useContent();
  const { ui, locale } = useLocale();
  const t = ui.departures;
  const openBooking = useUiStore((s) => s.openBooking);
  const [filters, setFilters] = useState(EMPTY);
  const set = (patch: Partial<typeof EMPTY>) => setFilters((current) => ({ ...current, ...patch }));

  const all = useMemo(
    () =>
      upcomingDepartures(tours).map(({ tour, departure }) => ({
        tour,
        departure,
        price: departure.price ?? tour.price,
        month: departure.start.slice(0, 7),
        level: levelOf(tour.difficulty),
        ...tourMeta(tour),
      })),
    [tours],
  );
  const years = departureYears(tours);
  const title = `${years} ${t.title}`.trim();

  const rows = all.filter(
    (row) =>
      (!filters.month || row.month === filters.month) &&
      (!filters.country || (row.countries as string[]).includes(filters.country)) &&
      (!filters.style || (row.styles as string[]).includes(filters.style)) &&
      (!filters.level || row.level === filters.level) &&
      (!filters.price || PRICES.some((p) => p.id === filters.price && row.price >= p.min && row.price <= p.max)) &&
      (!filters.guaranteed || row.departure.status === "guaranteed"),
  );

  // Only choices that lead somewhere are offered.
  const monthName = new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const selects = [
    {
      key: "month" as const,
      label: t.month,
      options: [...new Set(all.map((row) => row.month))].map((id) => ({ id, label: monthName.format(new Date(`${id}-01T00:00:00Z`)) })),
    },
    {
      key: "country" as const,
      label: t.destination,
      options: COUNTRIES.filter((c) => all.some((row) => row.countries.includes(c.id))).map((c) => ({ id: c.id, label: c[locale] })),
    },
    {
      key: "style" as const,
      label: t.style,
      options: STYLES.filter((s) => all.some((row) => row.styles.includes(s.id))).map((s) => ({ id: s.id, label: s[locale] })),
    },
    {
      key: "level" as const,
      label: t.difficulty,
      options: [...new Set(all.map((row) => row.level).filter(Boolean))].map((id) => ({ id, label: id })),
    },
    {
      key: "price" as const,
      label: t.priceRange,
      options: PRICES.filter((p) => all.some((row) => row.price >= p.min && row.price <= p.max)).map((p) => ({ id: p.id, label: p[locale] })),
    },
  ];

  return (
    <div className="bg-[#f8f4ea] text-[#0b1a33]">
      <section className="relative flex h-64 items-end justify-center overflow-hidden pb-10 sm:h-80 sm:pb-14">
        <Image
          src={pages.photos.hero}
          unoptimized={isForeignPhoto(pages.photos.hero)}
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-[50%_22%]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0b1a33]/45 via-[#0b1a33]/20 to-[#0b1a33]/45" />
        <h1 className="relative px-4 text-center font-display text-4xl font-semibold text-white drop-shadow-lg sm:text-6xl">{title}</h1>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {all.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:flex lg:items-center lg:justify-between">
            {selects.map((select) => (
              <div key={select.key} className="relative lg:min-w-0 lg:flex-1">
                <select
                  aria-label={select.label}
                  value={filters[select.key]}
                  onChange={(event) => set({ [select.key]: event.target.value })}
                  className="h-11 w-full appearance-none truncate rounded-md border border-[#0b1a33]/35 bg-white pl-3 pr-9 text-base outline-none focus-visible:ring-2 focus-visible:ring-brand-orange sm:text-sm"
                >
                  <option value="">{select.label}</option>
                  {select.options.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2" />
              </div>
            ))}
            <label className="flex h-11 cursor-pointer items-center gap-2.5 text-sm lg:pl-3">
              <input
                type="checkbox"
                checked={filters.guaranteed}
                onChange={(event) => set({ guaranteed: event.target.checked })}
                className="size-5 shrink-0 accent-[#c2500e]"
              />
              {t.guaranteedOnly}
            </label>
          </div>
        )}

        <div className="mt-6 overflow-hidden rounded-xl border border-[#0b1a33]/15 bg-white">
          {rows.length > 0 && (
            <div className={cn("hidden border-b border-[#0b1a33]/15 px-4 py-3 text-sm font-medium uppercase tracking-wider", COLUMNS)}>
              <span>{t.tour}</span>
              <span className="pl-4">{t.dates}</span>
              <span className="pl-4">{t.perPerson}</span>
              <span className="pl-4">{t.availability}</span>
              <span />
            </div>
          )}

          {rows.map(({ tour, departure: d, price }) => {
            const closed = d.status === "closed";
            const { icon: Icon, className } = BADGE[d.status];
            const detail = closed
              ? ""
              : d.status === "open" && d.toGuarantee
                ? ui.tourPage.toGuarantee(d.toGuarantee)
                : d.spotsLeft !== undefined
                  ? ui.tourPage.spotsLeft(d.spotsLeft)
                  : "";
            const dates = formatRange(d, locale);
            return (
              <div key={`${tour.slug}-${d.start}-${d.end ?? ""}`} className={cn("border-b border-[#0b1a33]/12 p-4 last:border-0 lg:py-3", COLUMNS)}>
                <Link href={`/tours/${tour.slug}`} className="group flex items-center gap-4">
                  <span className="relative h-[4.5rem] w-28 shrink-0 overflow-hidden rounded-md sm:w-36">
                    <Image src={tour.image} unoptimized={isForeignPhoto(tour.image)} alt="" fill sizes="144px" className="object-cover" />
                  </span>
                  <span className="font-display text-xl font-semibold leading-tight group-hover:text-brand-orange sm:text-2xl">{tour.title}</span>
                </Link>
                <div className="mt-3 flex items-baseline justify-between gap-3 lg:contents">
                  <div className="lg:self-stretch lg:border-l lg:border-[#0b1a33]/12 lg:pl-4 lg:flex lg:items-center">{dates}</div>
                  <div className="text-lg font-semibold lg:flex lg:items-center lg:self-stretch lg:border-l lg:border-[#0b1a33]/12 lg:pl-4">
                    ${price.toLocaleString("en-US")}
                    <span className="ml-1 text-sm font-normal lg:hidden">{t.perPersonShort}</span>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 lg:mt-0 lg:flex-col lg:items-start lg:justify-center lg:self-stretch lg:border-l lg:border-[#0b1a33]/12 lg:pl-4">
                  <span className={cn("inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold uppercase tracking-wider", className)}>
                    <Icon className="size-4" /> {t.status[d.status]}
                  </span>
                  {detail && <span className="text-sm">{detail}</span>}
                </div>
                <button
                  type="button"
                  onClick={() => openBooking(tour.slug, d.start, closed ? t.waitingNote(dates) : "")}
                  className={cn(
                    "mt-4 w-full rounded-md px-3 py-2.5 font-semibold transition lg:mt-0",
                    closed ? "border border-brand-orange text-brand-orange hover:bg-brand-orange/5" : "bg-brand-orange text-white hover:bg-brand-orange/90",
                  )}
                >
                  {closed ? t.waitingList : t.join}
                </button>
              </div>
            );
          })}

          {rows.length === 0 && (
            <div className="px-6 py-12 text-center">
              <p className="font-display text-2xl font-semibold">{all.length ? t.noMatch : t.none}</p>
              {all.length > 0 && (
                <button type="button" onClick={() => setFilters(EMPTY)} className="mt-3 font-semibold text-brand-orange hover:underline">
                  {ui.filters.reset}
                </button>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col items-center justify-center gap-4 py-8 sm:flex-row sm:gap-7">
          <span className="font-display text-2xl font-semibold">{t.ownDates}</span>
          <button
            type="button"
            onClick={() => openBooking(null, null, t.privateNote)}
            className="rounded-md border border-brand-orange px-6 py-2.5 font-semibold text-brand-orange hover:bg-brand-orange/5"
          >
            {t.privateTour}
          </button>
          {settings.whatsapp && (
            <a
              href={settings.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2.5 font-medium hover:underline sm:border-l sm:border-[#0b1a33]/30 sm:pl-7"
            >
              <span className="flex size-8 items-center justify-center rounded-full bg-[#25D366] text-white">
                <WhatsAppIcon className="size-5" />
              </span>
              {t.whatsapp}
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
