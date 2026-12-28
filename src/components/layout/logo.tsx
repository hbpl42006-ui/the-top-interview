import Image from "next/image";
import { cn } from "@/lib/utils";

export function Logo({ className, large = false }: { className?: string; large?: boolean }) {
  return (
    <span className={cn("flex items-center gap-2.5", large && "lg:gap-4", className)}>
      <Image
        src="/logo.png"
        alt=""
        width={128}
        height={128}
        loading="eager"
        className={cn("h-11 w-11 shrink-0 object-contain", large && "lg:h-16 lg:w-16")}
        sizes="64px"
      />
      <span
        className={cn(
          "translate-y-[0.07em] whitespace-nowrap font-serif text-[1.375rem] font-bold leading-none tracking-[-0.03em] text-foreground",
          large && "lg:text-[2.75rem]"
        )}
      >
        The Top Interview
      </span>
    </span>
  );
}
