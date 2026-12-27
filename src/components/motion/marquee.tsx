"use client";

import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Seamless horizontal ticker. Two identical tracks scroll in tandem, so the
 * loop has no visible seam; it pauses on hover and stops for reduced motion.
 */
export function Marquee({
  items,
  className,
  duration = 34,
}: {
  items: ReactNode[];
  className?: string;
  duration?: number;
}) {
  if (items.length === 0) return null;

  const track = (copy: string) => (
    <ul className="flex shrink-0 items-center gap-6 pe-6" aria-hidden={copy === "b"}>
      {items.map((item, index) => (
        <li
          key={`${copy}-${index}`}
          className="flex shrink-0 items-center gap-2 text-xs font-medium text-muted-foreground"
        >
          <span className="size-1.5 rounded-full bg-primary/60" />
          {item}
        </li>
      ))}
    </ul>
  );

  return (
    <div
      className={cn(
        "group/marquee relative overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_3%,black_97%,transparent)]",
        className,
      )}
    >
      <div
        className="flex w-max animate-[marquee-x_var(--marquee-duration)_linear_infinite] group-hover/marquee:[animation-play-state:paused] motion-reduce:animate-none"
        style={{ "--marquee-duration": `${duration}s` } as React.CSSProperties}
      >
        {track("a")}
        {track("b")}
      </div>
    </div>
  );
}
