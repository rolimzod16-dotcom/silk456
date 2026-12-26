"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { CalendarDays } from "lucide-react";
import { TripFinder } from "@/components/site/trip-finder";
import { useContent } from "@/lib/content-context";
import { useLocale, useText } from "@/lib/locale";
import { departureYears } from "@/lib/tours";
import { useUiStore } from "@/lib/ui-store";
import { cn, isForeignPhoto } from "@/lib/utils";

const action = "inline-flex h-12 items-center justify-center gap-2 rounded-lg px-6 text-base font-semibold transition";

export function Hero() {
  const openBooking = useUiStore((s) => s.openBooking);
  const { ui } = useLocale();
  const { tours, pages } = useContent();
  const tx = useText();
  const t = ui.hero;
  const home = pages.home;

  return (
    <section id="top" className="relative min-h-[100svh] w-full overflow-hidden scroll-mt-24">
      <Image
        src={pages.photos.hero}
        unoptimized={isForeignPhoto(pages.photos.hero)}
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover"
      />
      {/* Navy behind the text on the left, the photo stays clear on the right. */}
      <div className="absolute inset-0 bg-gradient-to-b from-navy/85 via-navy/60 to-navy/40 md:bg-gradient-to-r md:from-navy/95 md:via-navy/45 md:to-navy/0" />
      <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-navy/60 to-navy/0" />

      <div className="relative z-10 mx-auto flex min-h-[100svh] max-w-7xl flex-col px-4 pt-28 pb-8 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: "easeOut" }}
        >
          <div className="inline-block rounded-lg border border-white/80 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-white sm:text-xs">
            {tx(home.badge)}
          </div>

          <h1 className="mt-5 max-w-4xl font-display text-4xl font-semibold leading-[1.05] text-white sm:text-5xl md:text-6xl lg:text-7xl">
            {tx(home.titleStart)} <span className="block text-brand-amber">{tx(home.titleAccent)}</span>
          </h1>

          <p className="mt-5 max-w-2xl text-base leading-relaxed text-white/90 sm:text-lg">{tx(home.text)}</p>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Link href="/tours" className={cn(action, "bg-brand-orange text-white hover:bg-brand-orange/90")}>
              {t.viewTours}
            </Link>
            <Link href="/group-departures" className={cn(action, "bg-brand-amber text-navy hover:bg-brand-amber/90")}>
              <CalendarDays className="size-5" /> {`${departureYears(tours)} ${ui.departures.title}`.trim()}
            </Link>
            <button type="button" onClick={() => openBooking()} className={cn(action, "border border-white text-white hover:bg-white/10")}>
              {t.plan}
            </button>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.2, ease: "easeOut" }}
          className="mt-auto"
        >
          <TripFinder />
        </motion.div>

      </div>
    </section>
  );
}
