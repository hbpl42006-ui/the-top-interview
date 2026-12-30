import { Header } from "@/components/layout/header";
import { BreakingLine } from "@/components/layout/breaking-line";
import { Footer } from "@/components/layout/footer";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";
import { PageViews } from "@/components/layout/page-views";
import { getEmptySections } from "@/lib/data/sections";
import { StickyPlayer } from "@/components/podcast/sticky-player";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const hidden = await getEmptySections();

  return (
    <>
      <Header hidden={hidden} />
      <BreakingLine />
      <main id="main-content" className="flex-1 pb-16 lg:pb-0">
        {children}
      </main>
      <Footer />
      <MobileBottomNav hidden={hidden} />
      <StickyPlayer />
      {process.env.NEXT_PUBLIC_ANALYTICS_ENABLED === "true" && <PageViews />}
    </>
  );
}
