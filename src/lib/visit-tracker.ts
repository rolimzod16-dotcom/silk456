/** Browser side of the site's own statistics: one visit kept in memory, no cookies or local storage. */

const PAUSE = 30 * 60 * 1000;

function fresh() {
  return {
    id: Array.from(crypto.getRandomValues(new Uint8Array(12)), (n) => n.toString(16).padStart(2, "0")).join(""),
    start: new Date().toISOString(),
    seconds: 0,
    pages: 0,
    tours: [] as string[],
    whatsapp: 0,
    form: 0,
    referrer: document.referrer.slice(0, 2000),
    utm: (new URLSearchParams(location.search).get("utm_source") ?? "").slice(0, 100),
  };
}

let visit: ReturnType<typeof fresh> | null = null;
let visibleSince = 0;
let hiddenAt = 0;
let timer = 0;

function countTime() {
  const now = Date.now();
  if (visit && visibleSince) visit.seconds = Math.min(4 * 3600, visit.seconds + (now - visibleSince) / 1000);
  visibleSince = document.visibilityState === "visible" ? now : 0;
}

function send() {
  window.clearTimeout(timer);
  timer = 0;
  if (!visit) return;
  countTime();
  const body = JSON.stringify({ ...visit, seconds: Math.round(visit.seconds) });
  if (!navigator.sendBeacon?.("/api/visit", body)) {
    void fetch("/api/visit", { method: "POST", body, keepalive: true }).catch(() => {});
  }
}

function sendSoon() {
  if (!timer) timer = window.setTimeout(send, 1500);
}

function addPage(path: string) {
  if (!visit) return;
  visit.pages += 1;
  const tour = path.match(/^\/tours\/([a-z0-9-]+)$/)?.[1];
  if (tour && !visit.tours.includes(tour)) visit.tours.push(tour);
  sendSoon();
}

export function visitPage(path: string) {
  if (!visit) {
    visit = fresh();
    visibleSince = document.visibilityState === "visible" ? Date.now() : 0;
  }
  addPage(path);
}

export function visitForm(stage: "opened" | "started" | "sent") {
  const level = { opened: 1, started: 2, sent: 3 }[stage];
  if (!visit || visit.form >= level) return;
  visit.form = level;
  sendSoon();
}

export function visitWhatsApp() {
  if (!visit) return;
  visit.whatsapp = Math.min(50, visit.whatsapp + 1);
  send();
}

export function visitVisibility() {
  if (document.visibilityState === "hidden") {
    send();
    hiddenAt = Date.now();
    return;
  }
  // Back after a long break: a new visit starts.
  if (visit && hiddenAt && Date.now() - hiddenAt > PAUSE) {
    visit = { ...fresh(), referrer: "", utm: "" };
    addPage(location.pathname);
  }
  visibleSince = Date.now();
}
