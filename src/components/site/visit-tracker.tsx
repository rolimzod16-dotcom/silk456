"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { visitPage, visitVisibility, visitWhatsApp } from "@/lib/visit-tracker";

/** Feeds the "Аналитика" page of the admin. */
export function VisitTracker() {
  const pathname = usePathname();

  useEffect(() => {
    visitPage(pathname);
  }, [pathname]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const href = (event.target as Element | null)?.closest?.("a[href]")?.getAttribute("href") ?? "";
      if (/wa\.me|whatsapp\.com/i.test(href)) visitWhatsApp();
    };
    document.addEventListener("click", onClick, { capture: true });
    document.addEventListener("visibilitychange", visitVisibility);
    return () => {
      document.removeEventListener("click", onClick, { capture: true });
      document.removeEventListener("visibilitychange", visitVisibility);
    };
  }, []);

  return null;
}
