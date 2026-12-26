"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { BarChart3, CalendarDays, ClipboardList, ExternalLink, House, LogOut, Map as MapIcon, Settings } from "lucide-react";
import type { BookingLead, BookingStatus, InquiryLead } from "@/lib/leads";
import type { SiteContent } from "@/lib/site-content";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { buttonClass, inputClass } from "@/components/admin/fields";
import { AnalyticsPanel } from "@/components/admin/analytics-panel";
import { DatesPanel } from "@/components/admin/dates-panel";
import { OverviewPanel } from "@/components/admin/overview-panel";
import { BookingsPanel, InquiriesPanel } from "@/components/admin/leads-panel";
import { ToursPanel } from "@/components/admin/tours-panel";
import { TestimonialsPanel } from "@/components/admin/testimonials-panel";
import { SettingsPanel } from "@/components/admin/settings-panel";
import { CountriesPanel } from "@/components/admin/countries-panel";
import { FaqPanel } from "@/components/admin/faq-panel";
import { PagesPanel } from "@/components/admin/pages-panel";
import { TeamPanel } from "@/components/admin/team-panel";

type Tab = "overview" | "analytics" | "dates" | "bookings" | "inquiries" | "tours" | "countries" | "pages" | "faq" | "team" | "testimonials" | "settings";

type SubTab = { id: Tab; label: string; badge?: number };

export default function AdminPage() {
  const { toast } = useToast();
  const [ready, setReady] = useState(false);
  const [authed, setAuthed] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("overview");
  const [bookings, setBookings] = useState<BookingLead[]>([]);
  const [inquiries, setInquiries] = useState<InquiryLead[]>([]);
  const [content, setContent] = useState<SiteContent | null>(null);

  const load = useCallback(async () => {
    const [leadsRes, contentRes] = await Promise.all([
      fetch("/api/admin/leads", { cache: "no-store" }),
      fetch("/api/admin/content", { cache: "no-store" }),
    ]);
    if (leadsRes.status === 401 || contentRes.status === 401) {
      setAuthed(false);
      setReady(true);
      return;
    }
    const leads = await leadsRes.json();
    const data = await contentRes.json();
    if (!leadsRes.ok) setError(leads.error || "Не удалось открыть заявки.");
    setBookings(leads.bookings || []);
    setInquiries(leads.inquiries || []);
    setContent(data.content ?? null);
    setAuthed(true);
    setReady(true);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const onUnauthorized = useCallback(() => setAuthed(false), []);

  async function onLogin(event: FormEvent) {
    event.preventDefault();
    setError("");
    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || "Вход не удался.");
      return;
    }
    setPassword("");
    await load();
  }

  async function onLogout() {
    await fetch("/api/admin/logout", { method: "POST" });
    setAuthed(false);
    setBookings([]);
    setInquiries([]);
    setContent(null);
  }

  async function saveSection<K extends keyof SiteContent>(section: K, value: SiteContent[K]) {
    const response = await fetch("/api/admin/content", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ section, value }),
    });
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) {
      setAuthed(false);
      return false;
    }
    if (!response.ok || !data.ok) {
      toast({ title: "Не сохранилось", description: data.error || "Попробуйте ещё раз.", variant: "destructive" });
      return false;
    }
    setContent(data.content);
    toast({ title: "Сохранено", description: "Изменения уже на сайте." });
    return true;
  }

  async function onStatus(id: string, status: BookingStatus) {
    const response = await fetch("/api/admin/leads", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (response.ok) {
      setBookings((current) => current.map((b) => (b.id === id ? { ...b, status } : b)));
    }
  }

  async function onDeleteLead(kind: "booking" | "inquiry", id: string) {
    const response = await fetch("/api/admin/leads", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, id }),
    });
    if (!response.ok) {
      toast({ title: "Не удалось удалить", variant: "destructive" });
      return;
    }
    if (kind === "booking") setBookings((current) => current.filter((b) => b.id !== id));
    else setInquiries((current) => current.filter((i) => i.id !== id));
  }

  const newCount = bookings.filter((b) => b.status === "new").length;
  const settingsTabs: SubTab[] = [
    { id: "settings", label: "Контакты" },
    { id: "pages", label: "Страницы" },
    { id: "countries", label: "Страны" },
    { id: "faq", label: "FAQ" },
    { id: "team", label: "Команда" },
    { id: "testimonials", label: "Отзывы" },
  ];
  const leadTabs: SubTab[] = [
    { id: "bookings", label: "Заявки на тур", badge: newCount },
    { id: "inquiries", label: "Сообщения", badge: inquiries.length },
  ];
  const menu: { id: Tab; label: string; icon: typeof House; badge?: number; tabs?: SubTab[] }[] = [
    { id: "overview", label: "Обзор", icon: House },
    { id: "analytics", label: "Аналитика", icon: BarChart3 },
    { id: "bookings", label: "Заявки", icon: ClipboardList, badge: newCount, tabs: leadTabs },
    { id: "tours", label: "Туры", icon: MapIcon },
    { id: "dates", label: "Даты и цены", icon: CalendarDays },
    { id: "settings", label: "Настройки", icon: Settings, tabs: settingsTabs },
  ];
  const section = menu.find((item) => item.id === tab || item.tabs?.some((sub) => sub.id === tab)) ?? menu[0];

  if (!ready || !authed) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#0b1a33] px-4 py-10 text-[#0b1a33]">
        {!ready ? (
          <p className="text-sm text-white">Открываем…</p>
        ) : (
          <form onSubmit={onLogin} className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-sm">
            <h1 className="font-display text-3xl font-semibold">Great Silk Trails</h1>
            <label className="mt-5 block text-sm font-semibold" htmlFor="admin-password">
              Пароль
            </label>
            <input
              id="admin-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={cn(inputClass, "mt-2")}
              autoComplete="current-password"
            />
            {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
            <button type="submit" className={cn(buttonClass.primary, "mt-4")}>
              Войти
            </button>
          </form>
        )}
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#f1eeea] text-[#0b1a33] lg:pl-60">
      <aside className="bg-[#0b1a33] text-white lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-60 lg:flex-col lg:overflow-y-auto lg:px-3 lg:py-6">
        <div className="flex items-center gap-2.5 px-4 pt-4 lg:border-b lg:border-white/20 lg:px-2 lg:pb-5 lg:pt-0">
          <Image src="/brand/logo.png" alt="" width={756} height={571} sizes="96px" className="h-10 w-auto" />
          <span className="flex flex-col leading-none">
            <span className="font-display text-xl font-semibold">Great Silk Trails</span>
            <span className="mt-1 text-[10px] uppercase tracking-[0.2em] text-white/80">Silk Road Tours</span>
          </span>
          <div className="ml-auto flex lg:hidden">
            <a href="/" target="_blank" aria-label="Открыть сайт" className="p-2.5">
              <ExternalLink className="size-5" />
            </a>
            <button type="button" onClick={onLogout} aria-label="Выйти" className="p-2.5">
              <LogOut className="size-5" />
            </button>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto p-3 lg:mt-5 lg:flex-col lg:overflow-visible lg:p-0">
          {menu.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-current={section.id === item.id ? "page" : undefined}
              onClick={() => setTab(item.id)}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm transition lg:gap-4 lg:px-4 lg:py-3 lg:text-[15px]",
                section.id === item.id ? "bg-[#30497a]" : "text-white/90 hover:bg-white/10",
              )}
            >
              <item.icon className="size-5 shrink-0" />
              {item.label}
              {!!item.badge && <span className="rounded-full bg-[#f5a623] px-1.5 text-xs font-semibold text-[#0b1a33] lg:ml-auto">{item.badge}</span>}
            </button>
          ))}
        </nav>
        <div className="mt-auto hidden pt-6 text-sm text-white/75 lg:block">
          <a href="/" target="_blank" className="flex items-center gap-4 rounded-lg px-4 py-2.5 hover:bg-white/10">
            <ExternalLink className="size-5" /> Открыть сайт
          </a>
          <button type="button" onClick={onLogout} className="flex w-full items-center gap-4 rounded-lg px-4 py-2.5 hover:bg-white/10">
            <LogOut className="size-5" /> Выйти
          </button>
        </div>
      </aside>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {section.tabs && (
          <nav className="mb-6 flex gap-1 overflow-x-auto rounded-lg bg-white p-1 shadow-sm">
            {section.tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-md px-4 py-2 text-sm font-semibold transition",
                  tab === item.id ? "bg-[#0b1a33] text-white" : "text-[#0b1a33]/70 hover:bg-[#0b1a33]/5",
                )}
              >
                {item.label}
                {!!item.badge && <span className="rounded-full bg-[#f5a623] px-1.5 text-xs text-[#0b1a33]">{item.badge}</span>}
              </button>
            ))}
          </nav>
        )}

        {error && <p className="mb-4 text-sm text-red-700">{error}</p>}

        <div>
          {tab === "overview" && <OverviewPanel bookings={bookings} tours={content?.tours ?? []} onOpen={setTab} />}
          {tab === "analytics" && <AnalyticsPanel onUnauthorized={onUnauthorized} />}
          {content && tab === "dates" && <DatesPanel tours={content.tours} onSave={(value) => saveSection("tours", value)} />}
          {tab === "bookings" && (
            <BookingsPanel bookings={bookings} onStatus={onStatus} onDelete={(id) => onDeleteLead("booking", id)} />
          )}
          {tab === "inquiries" && (
            <InquiriesPanel inquiries={inquiries} onDelete={(id) => onDeleteLead("inquiry", id)} />
          )}
          {content && tab === "tours" && (
            <ToursPanel tours={content.tours} onSave={(value) => saveSection("tours", value)} />
          )}
          {content && tab === "countries" && (
            <CountriesPanel countries={content.countries} onSave={(value) => saveSection("countries", value)} />
          )}
          {content && tab === "pages" && <PagesPanel pages={content.pages} onSave={(value) => saveSection("pages", value)} />}
          {content && tab === "faq" && <FaqPanel items={content.faq} onSave={(value) => saveSection("faq", value)} />}
          {content && tab === "team" && <TeamPanel team={content.team} onSave={(value) => saveSection("team", value)} />}
          {content && tab === "testimonials" && (
            <TestimonialsPanel
              testimonials={content.testimonials}
              tourTitles={content.tours.map((t) => t.title)}
              onSave={(value) => saveSection("testimonials", value)}
            />
          )}
          {content && tab === "settings" && (
            <SettingsPanel settings={content.settings} onSave={(value) => saveSection("settings", value)} />
          )}
        </div>
      </main>
    </div>
  );
}
