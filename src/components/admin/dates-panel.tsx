"use client";

import { useState } from "react";
import { ExternalLink, Plus, Trash2 } from "lucide-react";
import type { Departure, Tour } from "@/lib/tours";
import { buttonClass, Field, inputClass, TextInput } from "@/components/admin/fields";
import { DEPARTURE_STATUS, optionalCount } from "@/components/admin/tours-panel";
import { cn } from "@/lib/utils";

type Row = Departure & { key: string; slug: string };

const toRows = (tours: Tour[]): Row[] =>
  tours
    .flatMap((tour) => (tour.departures ?? []).map((d, i) => ({ ...d, slug: tour.slug, key: `${tour.slug}-${i}` })))
    .sort((a, b) => a.start.localeCompare(b.start));

/** Every departure of every tour in one list; the same data as "Даты и цены" inside a tour. */
export function DatesPanel({ tours, onSave }: { tours: Tour[]; onSave: (tours: Tour[]) => Promise<boolean> }) {
  // Saving or editing a tour elsewhere brings new dates: start from them again.
  return <DatesEditor key={JSON.stringify(tours.map((t) => [t.slug, t.departures]))} tours={tours} onSave={onSave} />;
}

function DatesEditor({ tours, onSave }: { tours: Tour[]; onSave: (tours: Tour[]) => Promise<boolean> }) {
  const [initial] = useState(() => toRows(tours));
  const [rows, setRows] = useState(initial);
  const [tourFilter, setTourFilter] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(rows) !== JSON.stringify(initial);
  const today = new Date().toISOString().slice(0, 10);

  const update = (key: string, patch: Partial<Row>) => setRows((all) => all.map((row) => (row.key === key ? { ...row, ...patch } : row)));

  async function save() {
    const bad = rows.find((row) => !row.start || (row.end && row.end < row.start));
    if (bad) {
      const title = tours.find((tour) => tour.slug === bad.slug)?.title;
      setError(bad.start ? `${title}: дата конца раньше начала.` : `${title}: укажите дату начала.`);
      setTourFilter("");
      return;
    }
    setError("");
    setBusy(true);
    await onSave(
      tours.map((tour) => ({
        ...tour,
        departures: rows
          .filter((row) => row.slug === tour.slug)
          .map((row) => {
            const { key: _key, slug: _slug, ...departure } = row;
            void _key;
            void _slug;
            return departure;
          }),
      })),
    );
    setBusy(false);
  }

  const visible = rows.filter((row) => !tourFilter || row.slug === tourFilter);

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-4xl font-semibold">Даты и цены</h1>
        <a href="/group-departures" target="_blank" className={buttonClass.ghost}>
          <ExternalLink className="size-4" /> Страница на сайте
        </a>
      </div>
      <p className="mt-1 text-sm text-[#0b1a33]/65">Групповые выезды по всем турам. Прошедшие даты сами скрываются с сайта.</p>

      <div className="mt-5 flex flex-wrap gap-2">
        <select className={cn(inputClass, "w-full sm:w-72")} value={tourFilter} onChange={(e) => setTourFilter(e.target.value)} aria-label="Тур">
          <option value="">Все туры</option>
          {tours.map((tour) => (
            <option key={tour.slug} value={tour.slug}>
              {tour.title}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={buttonClass.ghost}
          disabled={!tours.length}
          onClick={() => setRows((all) => [{ key: crypto.randomUUID(), slug: tourFilter || tours[0].slug, start: "", status: "open" }, ...all])}
        >
          <Plus className="size-4" /> Добавить дату
        </button>
      </div>

      <div className="mt-4 space-y-3">
        {visible.length === 0 && <p className="text-sm text-[#0b1a33]/60">Дат пока нет.</p>}
        {visible.map((row) => {
          const past = !!row.start && row.start < today;
          return (
            <div key={row.key} className={cn("rounded-xl bg-white p-4 shadow-sm", past && "opacity-60")}>
              <div className="flex items-center gap-2">
                <select className={cn(inputClass, "min-w-0 flex-1 font-semibold")} value={row.slug} onChange={(e) => update(row.key, { slug: e.target.value })} aria-label="Тур">
                  {tours.map((tour) => (
                    <option key={tour.slug} value={tour.slug}>
                      {tour.title}
                    </option>
                  ))}
                </select>
                {past && <span className="text-xs">прошла</span>}
                <button
                  type="button"
                  className={buttonClass.danger}
                  aria-label="Удалить дату"
                  onClick={() => setRows((all) => all.filter((item) => item.key !== row.key))}
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
                <Field label="Начало">
                  <input type="date" className={inputClass} value={row.start} onChange={(e) => update(row.key, { start: e.target.value })} />
                </Field>
                <Field label="Конец">
                  <input type="date" className={inputClass} value={row.end ?? ""} onChange={(e) => update(row.key, { end: e.target.value || undefined })} />
                </Field>
                <Field label="Цена, $">
                  <TextInput
                    type="number"
                    min={0}
                    value={row.price ?? ""}
                    placeholder={String(tours.find((tour) => tour.slug === row.slug)?.price ?? "")}
                    onChange={(v) => update(row.key, { price: Number(v) || undefined })}
                  />
                </Field>
                <Field label="Статус">
                  <select className={inputClass} value={row.status} onChange={(e) => update(row.key, { status: e.target.value as Departure["status"] })}>
                    {Object.entries(DEPARTURE_STATUS).map(([value, text]) => (
                      <option key={value} value={value}>
                        {text}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Мест осталось">
                  <TextInput type="number" min={0} value={row.spotsLeft ?? ""} onChange={(v) => update(row.key, { spotsLeft: optionalCount(v) })} />
                </Field>
                <Field label="До гарантии">
                  <TextInput type="number" min={0} value={row.toGuarantee ?? ""} onChange={(v) => update(row.key, { toGuarantee: optionalCount(v) })} />
                </Field>
              </div>
            </div>
          );
        })}
      </div>

      {(dirty || error) && (
        <div className="sticky bottom-0 mt-4 flex flex-wrap items-center gap-3 border-t border-[#0b1a33]/15 bg-[#f1eeea]/95 py-3 backdrop-blur">
          <button type="button" className={buttonClass.primary} disabled={busy || !dirty} onClick={save}>
            {busy ? "Сохраняем…" : "Сохранить"}
          </button>
          <button
            type="button"
            className={buttonClass.ghost}
            onClick={() => {
              setRows(initial);
              setError("");
            }}
          >
            Отменить
          </button>
          {error && <p className="text-sm text-red-700">{error}</p>}
        </div>
      )}
    </section>
  );
}
