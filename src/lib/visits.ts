import { createHash } from "crypto";
import { readDoc, readRange, supabaseConfig, writeDoc } from "@/lib/store";

/**
 * Own visit statistics. Every visit is one small document, so parallel visitors never
 * overwrite each other. No cookies and no IP addresses are stored: a visitor is a hash
 * of IP + browser that changes every day and cannot be turned back.
 */

/** Days in the report follow the office clock (Tajikistan, UTC+5, no summer time). */
const OFFSET = 5 * 60 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;
const SAME_VISIT = 30 * 60 * 1000;

export type Visit = {
  /** Daily visitor hash. */
  visitor: string;
  start: string;
  /** Seconds the page was actually on screen. */
  seconds: number;
  pages: number;
  tours: string[];
  /** ISO country code, empty when unknown. */
  country: string;
  city: string;
  source: string;
  mobile: boolean;
  whatsapp: number;
  /** 0 — nothing, 1 — opened the form, 2 — started filling, 3 — sent. */
  form: number;
};

export type Share = { name: string; count: number; percent: number };
export type Report = {
  visitors: number;
  visits: number;
  avgSeconds: number;
  bounce: number;
  whatsapp: number;
  form: { opened: number; started: number; sent: number };
  chart: { key: string; visitors: number }[];
  countries: Share[];
  sources: Share[];
  tours: Share[];
  recent: Visit[];
};

export const localDay = (time: number) => new Date(time + OFFSET).toISOString().slice(0, 10);
const dayStart = (day: string) => Date.parse(`${day}T00:00:00Z`) - OFFSET;
export const addDays = (day: string, days: number) => new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);

export function visitorHash(ip: string, agent: string, now: number) {
  const secret = supabaseConfig()?.key || "local";
  return createHash("sha256").update(`${localDay(now)}|${secret}|${ip}|${agent}`).digest("hex").slice(0, 16);
}

const SOURCES: [RegExp, string][] = [
  [/(^|\.)google\./, "Google"],
  [/(^|\.)bing\./, "Bing"],
  [/(^|\.)(yandex\.|ya\.ru)/, "Яндекс"],
  [/duckduckgo\./, "DuckDuckGo"],
  [/(^|\.)ecosia\./, "Ecosia"],
  [/instagram/, "Instagram"],
  [/(^|\.)(facebook|fb|messenger)\b/, "Facebook"],
  [/(^|\.)(t\.me|telegram)/, "Telegram"],
  [/whatsapp|(^|\.)wa\.me/, "WhatsApp"],
  [/youtube|youtu\.be/, "YouTube"],
  [/tiktok/, "TikTok"],
  [/(^|\.)vk\.com/, "VK"],
  [/pinterest/, "Pinterest"],
  [/tripadvisor/, "Tripadvisor"],
  [/chatgpt|openai/, "ChatGPT"],
  [/perplexity/, "Perplexity"],
];

export const DIRECT = "Прямой заход";

/** Where the visitor came from: the ad tag first, then the referring site, then the app they opened it in. */
export function sourceOf({ utm, referrer, ownHost, agent }: { utm: string; referrer: string; ownHost: string; agent: string }) {
  const known = (value: string) => SOURCES.find(([pattern]) => pattern.test(value))?.[1];
  if (utm) {
    const tag = utm.toLowerCase();
    return known(tag) ?? (tag === "google" ? "Google" : tag === "ig" ? "Instagram" : tag === "yandex" ? "Яндекс" : tag.slice(0, 40));
  }
  let host = "";
  try {
    host = new URL(referrer).hostname.replace(/^www\./, "").toLowerCase();
  } catch {}
  if (host && host !== ownHost.replace(/^www\./, "").split(":")[0]) return known(host) ?? host.slice(0, 60);
  if (/Instagram/i.test(agent)) return "Instagram";
  if (/FBAN|FBAV/i.test(agent)) return "Facebook";
  return DIRECT;
}

const visitId = (start: string, id: string) => `visit-${localDay(Date.parse(start))}-${id}`;

/** Messages of one visit may arrive out of order, so every number only grows. */
export async function saveVisit(id: string, next: Visit) {
  const key = visitId(next.start, id);
  const old = (await readDoc(key)) as Visit | null;
  await writeDoc(key, old ? mergeVisits(old, next) : next);
}

function mergeVisits(a: Visit, b: Visit): Visit {
  return {
    ...a,
    seconds: Math.max(a.seconds, b.seconds),
    pages: Math.max(a.pages, b.pages),
    tours: [...new Set([...a.tours, ...b.tours])],
    whatsapp: Math.max(a.whatsapp, b.whatsapp),
    form: Math.max(a.form, b.form),
  };
}

export async function listVisits(from: string, to: string) {
  return (await readRange(`visit-${from}`, `visit-${addDays(to, 1)}`)) as Visit[];
}

/** A reload starts a new document; the same visitor within half an hour is still one visit. */
function joinReloads(visits: Visit[]) {
  const last = new Map<string, { visit: Visit; end: number }>();
  const result: Visit[] = [];
  for (const visit of [...visits].sort((a, b) => a.start.localeCompare(b.start))) {
    const start = Date.parse(visit.start);
    const end = start + visit.seconds * 1000;
    const previous = last.get(visit.visitor);
    if (previous && start - previous.end < SAME_VISIT) {
      const v = previous.visit;
      v.seconds += visit.seconds;
      v.pages += visit.pages;
      v.whatsapp += visit.whatsapp;
      v.form = Math.max(v.form, visit.form);
      v.tours = [...new Set([...v.tours, ...visit.tours])];
      previous.end = Math.max(previous.end, end);
      continue;
    }
    const copy = { ...visit };
    result.push(copy);
    last.set(visit.visitor, { visit: copy, end });
  }
  return result;
}

function shares(names: string[], limit: number): Share[] {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([name, count]) => ({ name, count, percent: Math.round((count / names.length) * 100) }));
}

/** Chart points: hours for one day, days up to three months, months beyond that. */
function buckets(from: string, to: string) {
  const days = Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1;
  if (days === 1) {
    const keys = Array.from({ length: 24 }, (_, hour) => `${from}T${String(hour).padStart(2, "0")}`);
    return { keys, length: 13 };
  }
  const all = Array.from({ length: days }, (_, i) => addDays(from, i));
  if (days <= 92) return { keys: all, length: 10 };
  return { keys: [...new Set(all.map((day) => day.slice(0, 7)))], length: 7 };
}

export function buildReport(raw: Visit[], from: string, to: string): Report {
  const visits = joinReloads(raw);
  const { keys, length } = buckets(from, to);
  const groups = new Map(keys.map((key) => [key, new Set<string>()]));
  for (const visit of visits) {
    const key = new Date(Date.parse(visit.start) + OFFSET).toISOString().slice(0, length);
    groups.get(key)?.add(visit.visitor);
  }
  const total = visits.length;
  const bounced = visits.filter((v) => v.pages <= 1 && v.seconds < 15 && !v.whatsapp && !v.form).length;
  const reached = (stage: number) => visits.filter((v) => v.form >= stage).length;
  return {
    visitors: new Set(visits.map((v) => v.visitor)).size,
    visits: total,
    avgSeconds: total ? Math.round(visits.reduce((sum, v) => sum + v.seconds, 0) / total) : 0,
    bounce: total ? Math.round((bounced / total) * 100) : 0,
    whatsapp: visits.reduce((sum, v) => sum + v.whatsapp, 0),
    form: { opened: reached(1), started: reached(2), sent: reached(3) },
    chart: keys.map((key) => ({ key, visitors: groups.get(key)!.size })),
    countries: shares(visits.map((v) => v.country), 6),
    sources: shares(visits.map((v) => v.source), 6),
    tours: shares(visits.flatMap((v) => v.tours), 6),
    recent: visits.slice(-30).reverse(),
  };
}

/** Invented visits for showing how the page will look; never stored and always labelled as demo. */
export function demoVisits(from: string, to: string, tours: string[]): Visit[] {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = <T,>(items: [T, number][]) => {
    let left = random() * items.reduce((sum, [, weight]) => sum + weight, 0);
    return (items.find(([, weight]) => (left -= weight) <= 0) ?? items[0])[0];
  };
  const visits: Visit[] = [];
  const now = Date.now();
  const days = Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1;
  for (let i = 0; i < days; i++) {
    const count = Math.round(28 + (i / days) * 22 + random() * 14);
    for (let n = 0; n < count; n++) {
      const time = dayStart(addDays(from, i)) + random() * DAY;
      const short = random() < 0.38;
      const form = !short && random() < 0.16 ? pick([[1, 35], [2, 38], [3, 27]]) : 0;
      if (time > now) continue;
      visits.push({
        visitor: `demo-${i}-${n}`,
        start: new Date(time).toISOString(),
        seconds: short ? Math.round(3 + random() * 10) : Math.round(60 + random() * 480),
        pages: short ? 1 : Math.round(2 + random() * 5),
        tours: short || !tours.length ? [] : [pick(tours.slice(0, 5).map((slug, k) => [slug, 40 / (k + 1)] as [string, number]))],
        country: pick([["DE", 34], ["US", 27], ["GB", 16], ["FR", 9], ["CH", 8], ["NL", 6]]),
        city: "",
        source: pick([["Google", 52], ["Instagram", 28], ["Facebook", 12], [DIRECT, 8]]),
        mobile: random() < 0.6,
        whatsapp: !short && random() < 0.07 ? 1 : 0,
        form,
      });
    }
  }
  return visits;
}
