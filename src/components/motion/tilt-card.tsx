"use client";

import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";

import { cn } from "@/lib/utils";

const SPRING = { stiffness: 210, damping: 24, mass: 0.7 };

type TiltCardProps = {
  children: ReactNode;
  className?: string;
  /** Maximum rotation on each axis, in degrees. */
  max?: number;
  /** Extra hover scale. */
  scale?: number;
  /** Cursor-following highlight inside the card. */
  glare?: boolean;
  style?: CSSProperties;
};

/**
 * Pointer-driven 3D tilt.
 *
 * The wrapper owns the perspective and the inner motion element owns the
 * rotation, so children can use <TiltLayer depth={n}> to sit on their own
 * plane without any of the parent's layout shifting. Touch pointers and
 * reduced-motion users get the flat card.
 */
export function TiltCard({
  children,
  className,
  max = 6,
  scale = 1.015,
  glare = true,
  style,
}: TiltCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [hovered, setHovered] = useState(false);

  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, SPRING);
  const sy = useSpring(py, SPRING);

  const rotateY = useTransform(sx, (value) => value * max * 2);
  const rotateX = useTransform(sy, (value) => value * -max * 2);

  const glareX = useTransform(sx, (value) => `${(value + 0.5) * 100}%`);
  const glareY = useTransform(sy, (value) => `${(value + 0.5) * 100}%`);
  const glareImage = useMotionTemplate`radial-gradient(22rem 16rem at ${glareX} ${glareY}, color-mix(in oklab, var(--primary) 20%, transparent), transparent 68%)`;

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (reduced || event.pointerType !== "mouse") return;
    const element = ref.current;
    if (!element) return;
    const rect = element.getBoundingClientRect();
    px.set((event.clientX - rect.left) / rect.width - 0.5);
    py.set((event.clientY - rect.top) / rect.height - 0.5);
  }

  function handlePointerLeave() {
    px.set(0);
    py.set(0);
    setHovered(false);
  }

  return (
    <div
      className={cn("group/tilt [perspective:1400px]", className)}
      style={style}
      onPointerMove={handlePointerMove}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={handlePointerLeave}
    >
      <motion.div
        ref={ref}
        className="relative h-full w-full [transform-style:preserve-3d]"
        style={{ rotateX, rotateY }}
        whileHover={reduced ? undefined : { scale }}
        transition={SPRING}
      >
        {children}
        {glare ? (
          <motion.span
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300"
            style={{ backgroundImage: glareImage, opacity: hovered && !reduced ? 1 : 0 }}
          />
        ) : null}
      </motion.div>
    </div>
  );
}

/** Put a child on its own depth plane inside a TiltCard. */
export function TiltLayer({
  depth = 0,
  className,
  children,
}: {
  depth?: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={className}
      style={{ transform: `translateZ(${depth}px)`, transformStyle: "preserve-3d" }}
    >
      {children}
    </div>
  );
}
