import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { InterviewCard } from "@/components/cards/interview-card";
import { getLatestInterviews } from "@/lib/data/interviews";
import { getHero } from "@/lib/data/hero";
import { getLocale, getDictionary } from "@/lib/i18n";

export async function TopInterviewSection() {
  const dict = getDictionary(await getLocale());
  const [{ shown }, latest] = await Promise.all([getHero(), getLatestInterviews(5)]);
  const items = latest.filter((i) => !shown.has(`/interview/${i.slug}`)).slice(0, 4);
  if (items.length === 0) return null;

  return (
    <section className="bg-surface py-12 sm:py-16">
      <Container>
        <SectionHeading
          title={dict.home.topInterview.title}
          subtitle={dict.home.topInterview.subtitle}
          href="/interviews"
        />
        <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 sm:mx-0 sm:grid sm:overflow-visible sm:px-0 sm:grid-cols-2 sm:gap-x-6 sm:gap-y-10 lg:grid-cols-4">
          {items.map((i) => (
            <div key={i.slug} className="w-[78%] shrink-0 snap-start sm:w-auto">
              <InterviewCard interview={i} />
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
