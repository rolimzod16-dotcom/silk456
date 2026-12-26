import type { Metadata } from "next";
import { GroupDepartures } from "@/components/site/group-departures";
import { JsonLd } from "@/components/site/json-ld";
import { getContent } from "@/lib/content";
import { breadcrumbLd, pageMeta } from "@/lib/seo";
import { departureYears } from "@/lib/tours";

const heading = (years: string) => `${years} Group Departures`.trim();

export async function generateMetadata(): Promise<Metadata> {
  const { tours } = await getContent();
  return pageMeta({
    title: `${heading(departureYears(tours))} in Central Asia`,
    description:
      "Fixed small-group departures on the Pamir Highway, in the Fann Mountains and across Central Asia: dates, price per person and places left.",
    path: "/group-departures",
  });
}

export default async function GroupDeparturesPage() {
  const { tours } = await getContent();
  return (
    <>
      <JsonLd data={breadcrumbLd([{ name: heading(departureYears(tours)), path: "/group-departures" }])} />
      <GroupDepartures />
    </>
  );
}
