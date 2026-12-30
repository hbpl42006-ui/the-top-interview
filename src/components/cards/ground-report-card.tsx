import Image from "@/components/ui/safe-image";
import Link from "next/link";
import { Play } from "lucide-react";
import { GroundReport } from "@/lib/types";
import { formatDate, textLang } from "@/lib/utils";

export function GroundReportCard({ report }: { report: GroundReport }) {
  return (
    <Link href={`/ground-report/${report.slug}`} prefetch={false} className="group flex flex-col">
      <div className="relative aspect-[3/2] w-full overflow-hidden rounded-sm bg-surface-muted">
        <Image
          src={report.image}
          alt={report.headline}
          fill
          className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
        />
        <span className="absolute bottom-3 left-3 flex items-center gap-2 text-white">
          <span className="slant flex h-9 w-12 items-center justify-center bg-brand transition-[width] duration-300 group-hover:w-16">
            <Play size={16} className="fill-white" />
          </span>
          {report.duration && (
            <span className="rounded-sm bg-ink/85 px-2 py-0.5 text-sm font-medium tabular-nums">{report.duration}</span>
          )}
        </span>
      </div>
      <p className="mt-4 text-[15px] font-semibold leading-snug text-accent">{report.location}</p>
      <h3 lang={textLang(report.headline)} className="headline mt-1.5 line-clamp-4 text-[1.375rem]">
        <span className="link-line">{report.headline}</span>
      </h3>
      <p className="mt-2 line-clamp-2 text-base text-muted">{report.excerpt}</p>
      <p className="mt-2 text-sm text-muted">
        {report.reporterName && <span className="mr-2.5 font-semibold text-foreground">{report.reporterName}</span>}
        {formatDate(report.publishedAt)}
      </p>
    </Link>
  );
}
