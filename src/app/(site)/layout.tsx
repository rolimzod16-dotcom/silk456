import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import { BookingDialog } from "@/components/site/booking-dialog";
import { JsonLd } from "@/components/site/json-ld";
import { WhatsAppButton } from "@/components/site/whatsapp-button";
import { VisitTracker } from "@/components/site/visit-tracker";
import { getContent } from "@/lib/content";
import { ContentProvider, LocalizedContent } from "@/lib/content-context";
import { LocaleProvider } from "@/lib/locale";
import { organizationLd } from "@/lib/seo";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const content = await getContent();
  return (
    <ContentProvider content={content}>
      <JsonLd data={organizationLd(content.settings)} />
      <LocaleProvider>
        <LocalizedContent>
        <div className="flex min-h-screen flex-col bg-background">
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <SiteFooter />
          <BookingDialog />
          <WhatsAppButton />
          <VisitTracker />
        </div>
        </LocalizedContent>
      </LocaleProvider>
    </ContentProvider>
  );
}
