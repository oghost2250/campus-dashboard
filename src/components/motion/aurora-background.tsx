"use client";

import { useEffect } from "react";
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "framer-motion";

/**
 * Ambient backdrop for the app shell: three slow drifting colour fields, a
 * cursor-following spotlight, and a masked grid. Purely decorative - it sits
 * behind everything and never takes pointer events.
 */
export function AuroraBackground() {
  const reduced = useReducedMotion();
  const x = useMotionValue(62);
  const y = useMotionValue(14);
  const sx = useSpring(x, { stiffness: 45, damping: 18, mass: 0.9 });
  const sy = useSpring(y, { stiffness: 45, damping: 18, mass: 0.9 });
  const spotlight = useMotionTemplate`radial-gradient(46rem 30rem at ${sx}% ${sy}%, color-mix(in oklab, var(--primary) 14%, transparent), transparent 70%)`;

  useEffect(() => {
    if (reduced) return;
    function onMove(event: PointerEvent) {
      if (event.pointerType !== "mouse") return;
      x.set((event.clientX / window.innerWidth) * 100);
      y.set((event.clientY / window.innerHeight) * 100);
    }
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [reduced, x, y]);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div className="absolute inset-0 bg-mesh" />

      <div
        className="aurora-blob animate-[aurora-drift_26s_ease-in-out_infinite]"
        style={{
          top: "-14rem",
          left: "-10rem",
          width: "46rem",
          height: "34rem",
          background:
            "radial-gradient(circle at 35% 35%, color-mix(in oklab, var(--primary) 34%, transparent), transparent 68%)",
          opacity: 0.55,
        }}
      />
      <div
        className="aurora-blob animate-[aurora-drift_34s_ease-in-out_infinite]"
        style={{
          top: "-8rem",
          right: "-12rem",
          width: "42rem",
          height: "32rem",
          background:
            "radial-gradient(circle at 55% 45%, color-mix(in oklab, var(--chart-2) 30%, transparent), transparent 70%)",
          opacity: 0.45,
          animationDelay: "-8s",
        }}
      />
      <div
        className="aurora-blob animate-[aurora-drift_40s_ease-in-out_infinite]"
        style={{
          bottom: "-16rem",
          left: "38%",
          width: "44rem",
          height: "30rem",
          background:
            "radial-gradient(circle at 50% 50%, color-mix(in oklab, var(--chart-3) 26%, transparent), transparent 70%)",
          opacity: 0.4,
          animationDelay: "-16s",
        }}
      />

      <motion.div className="absolute inset-0" style={{ backgroundImage: spotlight }} />

      <div className="absolute inset-0 opacity-[0.5] dark:opacity-[0.35] [background-image:linear-gradient(to_right,color-mix(in_oklab,var(--foreground)_7%,transparent)_1px,transparent_1px),linear-gradient(to_bottom,color-mix(in_oklab,var(--foreground)_7%,transparent)_1px,transparent_1px)] [background-size:64px_64px] [mask-image:radial-gradient(60rem_40rem_at_50%_0%,black,transparent_75%)]" />
    </div>
  );
}
