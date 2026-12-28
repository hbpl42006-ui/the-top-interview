import { Container } from "@/components/ui/container";
import { NewsletterForm } from "@/components/home/newsletter-form";
import { getLocale, getDictionary } from "@/lib/i18n";

export { NewsletterForm };

export async function NewsletterSection() {
  const dict = getDictionary(await getLocale());
  return (
    <section className="bg-surface">
      <Container className="grid items-center gap-x-10 gap-y-6 py-14 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <h2 className="headline text-3xl sm:text-4xl">{dict.newsletter.heading}</h2>
          <p className="mt-3 max-w-[60ch] text-muted">{dict.newsletter.body}</p>
        </div>
        <div className="lg:col-span-5 lg:justify-self-end">
          <NewsletterForm />
        </div>
      </Container>
    </section>
  );
}
