"use client";

import { useEffect, useMemo, useState } from "react";
import { Clock, CornerUpRight, MessageCircle, Smartphone, Monitor, Users } from "lucide-react";
import type { Report, Share, Visit } from "@/lib/visits";
import { inputClass } from "@/components/admin/fields";
import { cn } from "@/lib/utils";

type Period = "day" | "week" | "month" | "year" | "custom";
const PERIODS: { id: Period; label: string }[] = [
  { id: "day", label: "День" },
  { id: "week", label: "Неделя" },
  { id: "month", label: "Месяц" },
  { id: "year", label: "Год" },
  { id: "custom", label: "Период" },
];

const number = new Intl.NumberFormat("ru-RU");
const regions = new Intl.DisplayNames("ru", { type: "region", style: "short" });
const visitTime = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

const countryName = (code: string) => {
  try {
    return code ? (regions.of(code) ?? code) : "Не определена";
  } catch {
    return code;
  }
};

export function duration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  return minutes ? `${minutes} мин ${seconds % 60} с` : `${seconds} с`;
}

/** "2027-03-04T15" → "15:00", "2027-03-04" → "4 мар", "2027-03" → "мар 2027". */
function keyLabel(key: string) {
  if (key.length === 13) return `${key.slice(11)}:00`;
  const date = new Date(`${key.length === 7 ? `${key}-01` : key}T12:00:00Z`);
  const month = new Intl.DateTimeFormat("ru-RU", { month: "short", timeZone: "UTC" }).format(date).replace(".", "");
  return key.length === 7 ? `${month} ${key.slice(0, 4)}` : `${Number(key.slice(8))} ${month}`;
}

export function AnalyticsPanel({ onUnauthorized }: { onUnauthorized: () => void }) {
  const [period, setPeriod] = useState<Period>("month");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [demo, setDemo] = useState(false);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");

  const query = useMemo(() => {
    if (period === "custom" && !(from && to)) return null;
    const params = new URLSearchParams(period === "custom" ? { from, to } : { period });
    if (demo) params.set("demo", "1");
    return params.toString();
  }, [period, from, to, demo]);

  useEffect(() => {
    if (!query) return;
    const abort = new AbortController();
    fetch(`/api/admin/analytics?${query}`, { cache: "no-store", signal: abort.signal })
      .then(async (response) => {
        if (response.status === 401) return onUnauthorized();
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        setReport(data.report);
        setError("");
      })
      .catch((reason: Error) => {
        if (!abort.signal.aborted) setError(reason.message || "Не удалось открыть статистику.");
      });
    return () => abort.abort();
  }, [query, onUnauthorized]);

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-4xl font-semibold">Аналитика сайта</h1>
          {demo && (
            <span className="rounded-md border border-[#d9772b] bg-[#fdf0e2] px-2.5 py-1 text-sm font-medium text-[#b4530f]">Демо-данные</span>
          )}
        </div>
        <div className="flex max-w-full overflow-x-auto rounded-lg border border-[#0b1a33]/20 bg-white p-0.5" role="group" aria-label="Период">
          {PERIODS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={period === item.id}
              onClick={() => setPeriod(item.id)}
              className={cn("rounded-md px-3 py-1.5 text-sm sm:px-4", period === item.id ? "bg-[#0b1a33] text-white" : "hover:bg-[#0b1a33]/5")}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {period === "custom" && (
        <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
          <label className="flex items-center gap-2">
            с <input type="date" className={cn(inputClass, "w-40")} value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="flex items-center gap-2">
            по <input type="date" className={cn(inputClass, "w-40")} value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
        </div>
      )}

      {error && <p className="mt-4 text-sm text-red-700">{error}</p>}
      {!report && !error && <p className="mt-8 text-sm">Считаем…</p>}

      {report && (
        <div className="mt-6 space-y-4">
          {(demo || report.visits === 0) && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white px-4 py-3 text-sm shadow-sm">
              <span>
                {demo
                  ? "Это пример, а не настоящие посетители."
                  : "За этот период посещений пока нет. Они появляются здесь сразу после захода на сайт."}
              </span>
              <button type="button" onClick={() => setDemo(!demo)} className="font-semibold text-[#c2500e] hover:underline">
                {demo ? "Показать настоящие данные" : "Посмотреть на примере"}
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <Kpi icon={Users} tone="bg-[#e3effc] text-[#1d4f91]" label="Посетители" value={number.format(report.visitors)} />
            <Kpi icon={Clock} tone="bg-[#e6f3e4] text-[#2f6b34]" label="Среднее время" value={duration(report.avgSeconds)} />
            <Kpi
              icon={CornerUpRight}
              tone="bg-[#fde8e6] text-[#b04a42]"
              label="Отказы"
              value={`${report.bounce}%`}
              hint="Открыли одну страницу и ушли быстрее 15 секунд"
            />
            <Kpi icon={MessageCircle} tone="bg-[#e6f3e4] text-[#1f7a3a]" label="WhatsApp" value={number.format(report.whatsapp)} hint="Нажатия на кнопки WhatsApp" />
          </div>

          <div className="grid gap-4 xl:grid-cols-[1.75fr_1fr]">
            <Panel title="Посещаемость">
              <VisitorsChart points={report.chart} />
            </Panel>
            <Panel title="Заявки">
              <Funnel form={report.form} />
            </Panel>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Panel title="Страны">
              <Bars items={report.countries.map((item) => ({ ...item, name: countryName(item.name) }))} colors={["#c2611f", "#eaae48", "#f3d08e"]} />
            </Panel>
            <Panel title="Источники">
              <Bars items={report.sources} colors={["#3f8a3c", "#86bb76", "#b9d9ae"]} />
            </Panel>
            <Panel title="Популярные туры">
              <Bars items={report.tours} colors={["#5a3696", "#9c7fd0", "#c9b2f2"]} />
            </Panel>
          </div>

          {report.recent.length > 0 && (
            <Panel title="Кто заходил">
              <RecentVisits visits={report.recent} />
            </Panel>
          )}
        </div>
      )}
    </section>
  );
}

export function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl bg-white p-4 shadow-sm sm:p-5">
      <h2 className="font-display text-2xl font-semibold">{title}</h2>
      <div className="mt-3">{children}</div>
    </div>
  );
}

export function Kpi({
  icon: Icon,
  tone,
  label,
  value,
  hint,
}: {
  icon: typeof Users;
  tone: string;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-white p-3 shadow-sm sm:gap-4 sm:p-4" title={hint}>
      <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg sm:size-12", tone)}>
        <Icon className="size-5 sm:size-6" />
      </span>
      <div className="min-w-0">
        <div className="text-xs text-[#0b1a33]/75 sm:text-sm">{label}</div>
        <div className="font-display text-xl font-semibold leading-tight tabular-nums sm:text-3xl">{value}</div>
      </div>
    </div>
  );
}

const W = 720;
const H = 260;
const PAD = { left: 44, right: 16, top: 12, bottom: 30 };

function VisitorsChart({ points }: { points: Report["chart"] }) {
  const [active, setActive] = useState<number | null>(null);
  const highest = Math.max(...points.map((p) => p.visitors), 1);
  // A round step that gives at most five grid lines and never splits a person.
  const power = 10 ** Math.floor(Math.log10(highest / 4 || 1));
  const step = Math.max(1, [1, 2, 5, 10].map((n) => n * power).find((n) => highest / n <= 5) ?? 1);
  const top = Math.ceil(highest / step) * step;
  const x = (i: number) => PAD.left + (points.length > 1 ? (i / (points.length - 1)) * (W - PAD.left - PAD.right) : (W - PAD.left - PAD.right) / 2);
  const y = (value: number) => H - PAD.bottom - (value / top) * (H - PAD.top - PAD.bottom);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.visitors).toFixed(1)}`).join(" ");
  const every = Math.ceil(points.length / 8);
  const shown = active !== null ? points[active] : null;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label={`Посетители по времени, максимум ${highest}`}
        onPointerLeave={() => setActive(null)}
        onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          const position = ((event.clientX - box.left) / box.width) * W;
          const ratio = (position - PAD.left) / (W - PAD.left - PAD.right);
          setActive(Math.min(points.length - 1, Math.max(0, Math.round(ratio * (points.length - 1)))));
        }}
      >
        {Array.from({ length: top / step + 1 }, (_, i) => i * step).map((value) => (
          <g key={value}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(value)} y2={y(value)} stroke="#0b1a33" strokeOpacity={0.14} />
            <text x={PAD.left - 8} y={y(value) + 4} textAnchor="end" fontSize={12} fill="#0b1a33">
              {number.format(value)}
            </text>
          </g>
        ))}
        {points.length > 1 && (
          <>
            <path d={`${line} L${x(points.length - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill="#2f7de1" fillOpacity={0.2} />
            <path d={line} fill="none" stroke="#1767c9" strokeWidth={2} strokeLinejoin="round" />
          </>
        )}
        {points.map((p, i) => (
          <g key={p.key}>
            {(points.length <= 40 || i === active) && (
              <circle cx={x(i)} cy={y(p.visitors)} r={i === active ? 5 : 3} fill={i === active ? "#1767c9" : "#fff"} stroke="#1767c9" strokeWidth={1.8} />
            )}
            {i % every === 0 && (
              <text x={x(i)} y={H - 8} textAnchor={i === 0 ? "start" : "middle"} fontSize={12} fill="#0b1a33">
                {keyLabel(p.key)}
              </text>
            )}
          </g>
        ))}
      </svg>
      {shown && active !== null && (
        <div
          className="pointer-events-none absolute top-0 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#0b1a33] px-2.5 py-1 text-xs text-white"
          style={{ left: `${Math.min(88, Math.max(12, (x(active) / W) * 100))}%` }}
        >
          {keyLabel(shown.key)}: {number.format(shown.visitors)}
        </div>
      )}
    </div>
  );
}

function Funnel({ form }: { form: Report["form"] }) {
  const rows = [
    { label: "Открыли форму", value: form.opened, color: "#164b96" },
    { label: "Начали заполнять", value: form.started, color: "#2f74cc" },
    { label: "Отправили", value: form.sent, color: "#74b3f7" },
  ];
  const max = Math.max(form.opened, 1);
  return (
    <div className="space-y-4">
      {rows.map((row) => (
        <div key={row.label}>
          <div className="text-sm">{row.label}</div>
          <div className="mt-1 flex items-center gap-3">
            <div className="h-4 flex-1 overflow-hidden rounded bg-[#0b1a33]/8">
              <div className="h-full rounded" style={{ width: `${(row.value / max) * 100}%`, backgroundColor: row.color }} />
            </div>
            <span className="w-10 text-right font-semibold tabular-nums">{number.format(row.value)}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function Bars({ items, colors }: { items: Share[]; colors: string[] }) {
  if (!items.length) return <p className="text-sm text-[#0b1a33]/60">Пока нет данных.</p>;
  const max = Math.max(...items.map((item) => item.percent), 1);
  return (
    <ol className="space-y-3 text-sm">
      {items.map((item, i) => (
        <li key={item.name} className="grid grid-cols-[1fr_38%_2.6rem] items-center gap-2" title={`${item.name}: ${number.format(item.count)}`}>
          <span className="line-clamp-2 break-words leading-tight">
            {i + 1}. {item.name}
          </span>
          <span className="h-3">
            <span className="block h-full rounded-sm" style={{ width: `${(item.percent / max) * 100}%`, backgroundColor: colors[Math.min(i, colors.length - 1)] }} />
          </span>
          <span className="text-right tabular-nums">{item.percent}%</span>
        </li>
      ))}
    </ol>
  );
}

const FORM_STAGE = ["", "Открыл форму", "Начал заполнять", "Отправил заявку"];

function RecentVisits({ visits }: { visits: Visit[] }) {
  return (
    <ul className="divide-y divide-[#0b1a33]/10 text-sm">
      {visits.map((visit) => {
        const Device = visit.mobile ? Smartphone : Monitor;
        const actions = [FORM_STAGE[visit.form], visit.whatsapp ? "Нажал WhatsApp" : ""].filter(Boolean);
        return (
          <li key={`${visit.visitor}-${visit.start}`} className="grid items-start gap-x-4 gap-y-1 py-2.5 sm:grid-cols-[8rem_1.2fr_1fr_1.6fr]">
            <span className="text-[#0b1a33]/65">{visitTime.format(new Date(visit.start))}</span>
            <span className="flex items-center gap-1.5 font-medium">
              <Device className="size-4 shrink-0 text-[#0b1a33]/50" aria-label={visit.mobile ? "Телефон" : "Компьютер"} />
              {[countryName(visit.country), visit.city].filter(Boolean).join(", ")}
            </span>
            <span>{visit.source}</span>
            <span>
              {visit.pages} стр. · {duration(visit.seconds)}
              {visit.tours.length > 0 && <span className="block text-xs text-[#0b1a33]/65">{visit.tours.join(", ")}</span>}
              {actions.length > 0 && <span className="block text-xs font-semibold text-[#c2500e]">{actions.join(" · ")}</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
