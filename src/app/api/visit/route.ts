import { after } from "next/server";
import { z } from "zod";
import { isAdmin } from "@/lib/admin-session";
import { clientIp, rateLimited } from "@/lib/forms";
import { saveVisit, sourceOf, visitorHash } from "@/lib/visits";

const schema = z.object({
  id: z.string().regex(/^[a-z0-9]{12,40}$/),
  start: z.iso.datetime(),
  seconds: z.number().int().min(0).max(4 * 3600),
  pages: z.number().int().min(1).max(500),
  tours: z.array(z.string().regex(/^[a-z0-9-]{1,80}$/)).max(40),
  whatsapp: z.number().int().min(0).max(50),
  form: z.number().int().min(0).max(3),
  referrer: z.string().max(2000),
  utm: z.string().max(100),
});

const BOT = /bot|crawl|spider|slurp|preview|lighthouse|headless|pingdom|monitor|facebookexternalhit|python|curl|wget/i;
const done = () => new Response(null, { status: 204 });

export async function POST(req: Request) {
  const agent = req.headers.get("user-agent") ?? "";
  const ip = clientIp(req);
  // The team's own visits would distort the numbers.
  if (!agent || BOT.test(agent) || rateLimited(`visit:${ip}`, 300) || (await isAdmin())) return done();

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return done();
  const { id, referrer, utm, ...data } = parsed.data;
  const now = Date.now();
  const start = Date.parse(data.start);
  // A wrong clock on the visitor's device must not put the visit on another day.
  if (start > now + 60_000 || start < now - 24 * 60 * 60 * 1000) data.start = new Date(now - data.seconds * 1000).toISOString();

  let city = "";
  try {
    city = decodeURIComponent(req.headers.get("x-vercel-ip-city") ?? "").slice(0, 60);
  } catch {}

  after(() =>
    saveVisit(id, {
      ...data,
      visitor: visitorHash(ip, agent, Date.parse(data.start)),
      country: (req.headers.get("x-vercel-ip-country") ?? "").slice(0, 2).toUpperCase(),
      city,
      source: sourceOf({ utm, referrer, ownHost: req.headers.get("host") ?? "", agent }),
      mobile: /Mobi|Android|iPhone|iPad/i.test(agent),
    }).catch((error) => console.error("[visit] save failed", error)),
  );
  return done();
}
