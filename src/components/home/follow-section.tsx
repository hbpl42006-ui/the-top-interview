import { MessageCircle, Send } from "lucide-react";
import { FaYoutube, FaInstagram, FaFacebook, FaXTwitter } from "react-icons/fa6";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { SITE, SOCIAL_LINKS } from "@/lib/constants";
import { getLocale, getDictionary } from "@/lib/i18n";

const ICONS: Record<string, React.ComponentType<{ size?: number }>> = {
  youtube: FaYoutube,
  instagram: FaInstagram,
  facebook: FaFacebook,
  twitter: FaXTwitter,
  whatsapp: MessageCircle,
  telegram: Send,
};

const STATS: Record<string, string> = {
  YouTube: "Visit Channel",
  Instagram: "Visit Profile",
  Facebook: "Visit Page",
  "Facebook Podcast India": "Visit Page",
  "X / Twitter": "Visit Profile",
  "WhatsApp Channel": "Visit Channel",
  Telegram: "Visit Channel",
};

export async function FollowSection() {
  const dict = getDictionary(await getLocale());
  return (
    <section className="py-12 sm:py-16">
      <Container>
        <SectionHeading title={dict.home.followSection.title} className="mb-2" />
        <div className="grid grid-cols-1 gap-x-10 sm:grid-cols-2 lg:grid-cols-4">
          {SOCIAL_LINKS.map((s) => {
            const Icon = ICONS[s.icon];
            return (
              <a
                key={s.label}
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${s.label} — The Top Interview`}
                className="group flex items-center gap-4 border-b border-border py-4"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-charcoal text-background transition-colors group-hover:bg-brand group-hover:text-white">
                  {Icon && <Icon size={19} />}
                </span>
                <span className="min-w-0">
                  <span className="block font-bold leading-snug">{s.label}</span>
                  <span className="block text-sm text-muted">{STATS[s.label] ?? SITE.name}</span>
                </span>
              </a>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
