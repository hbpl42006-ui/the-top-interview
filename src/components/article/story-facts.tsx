import { HelpCircle, MapPin, Clock3, UserRound, Sparkles } from "lucide-react";

export function StoryFacts({
  what,
  where,
  when,
  who,
  whyItMatters,
}: {
  what: string;
  where: string;
  when: string;
  who: string;
  whyItMatters: string;
}) {
  const rows = [
    { icon: HelpCircle, label: "What?", value: what },
    { icon: MapPin, label: "Where?", value: where },
    { icon: Clock3, label: "When?", value: when },
    { icon: UserRound, label: "Who?", value: who },
    { icon: Sparkles, label: "Why It Matters?", value: whyItMatters },
  ];

  return (
    <section className="my-8 border-y border-charcoal py-5">
      <h2 className="mb-4 text-lg font-bold">At a Glance</h2>
      <dl className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
        {rows.filter((r) => r.value).map((r) => (
          <div key={r.label} className="flex gap-3">
            <r.icon size={18} className="mt-1 shrink-0 text-accent" />
            <div>
              <dt className="text-sm text-muted">{r.label}</dt>
              <dd className="font-medium leading-snug text-foreground">{r.value}</dd>
            </div>
          </div>
        ))}
      </dl>
    </section>
  );
}
