"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  CalendarDays,
  CheckCircle2,
  GraduationCap,
  Plus,
  Sparkles,
  Timer,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Marquee } from "@/components/motion/marquee";
import { TiltCard, TiltLayer } from "@/components/motion/tilt-card";
import { formatClock, type ClockFormat } from "@/lib/time";
import type { Locale } from "@/i18n/config";

export type HeroClass = {
  id: string;
  title: string;
  code: string;
  room: string | null;
  startTime: string;
  endTime: string;
  /** Minutes from "now" to the start. Zero or less means it is running. */
  minutesUntil: number;
};

export type HeroPanelProps = {
  greeting: string;
  firstName: string;
  dateLabel: string;
  subtitle: string;
  nextClass: HeroClass | null;
  todayCount: number;
  stats: {
    dueThisWeek: number;
    completed: number;
    gpa: number | null;
    focusMinutes: number;
  };
  marquee: string[];
  timeFormat: ClockFormat;
  locale: Locale;
  labels: {
    nextClass: string;
    startsIn: string;
    liveNow: string;
    minutes: string;
    noMoreClasses: string;
    newTask: string;
    viewSchedule: string;
    dueSoon: string;
    completedTasks: string;
    currentGpa: string;
    focusMinutes: string;
    todayClasses: string;
    classesToday: string;
  };
};

function CountdownRing({ minutesUntil }: { minutesUntil: number }) {
  const reduced = useReducedMotion();
  const running = minutesUntil <= 0;
  const ratio = running ? 1 : Math.min(1, Math.max(0.06, 1 - minutesUntil / 120));
  const radius = 20;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="relative grid size-14 shrink-0 place-items-center">
      <svg viewBox="0 0 48 48" className="absolute inset-0 -rotate-90">
        <circle
          cx="24"
          cy="24"
          r={radius}
          fill="none"
          strokeWidth="3.5"
          className="stroke-border"
        />
        <motion.circle
          cx="24"
          cy="24"
          r={radius}
          fill="none"
          strokeWidth="3.5"
          strokeLinecap="round"
          className={running ? "stroke-success" : "stroke-primary"}
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference * (1 - ratio) }}
          transition={{ duration: reduced ? 0 : 1.1, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
        />
      </svg>
      <span className="relative text-[11px] font-semibold tabular-nums">
        {running ? "•" : minutesUntil}
      </span>
    </div>
  );
}

export function HeroPanel({
  greeting,
  firstName,
  dateLabel,
  subtitle,
  nextClass,
  todayCount,
  stats,
  marquee,
  timeFormat,
  locale,
  labels,
}: HeroPanelProps) {
  const reduced = useReducedMotion();

  return (
    <TiltCard max={4.5} scale={1.004} className="relative">
      <div className="hero-surface relative overflow-hidden rounded-3xl border border-border/60 shadow-soft">
        <div aria-hidden className="halo-ring absolute -inset-10 opacity-30 dark:opacity-25" />
        <div
          aria-hidden
          className="absolute inset-0 opacity-[0.5] dark:opacity-[0.35] [background-image:linear-gradient(to_right,color-mix(in_oklab,var(--foreground)_6%,transparent)_1px,transparent_1px),linear-gradient(to_bottom,color-mix(in_oklab,var(--foreground)_6%,transparent)_1px,transparent_1px)] [background-size:48px_48px] [mask-image:radial-gradient(40rem_24rem_at_20%_0%,black,transparent_72%)]"
        />

        <div className="relative p-5 sm:p-7">
          <div className="grid gap-6 lg:grid-cols-[1.45fr_1fr] lg:items-center">
            <TiltLayer depth={34} className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/70 px-3 py-1 text-[11px] font-medium text-muted-foreground backdrop-blur">
                  <span className="relative flex size-1.5">
                    <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary/70 motion-reduce:hidden" />
                    <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
                  </span>
                  {dateLabel}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-background/70 px-3 py-1 text-[11px] font-medium text-muted-foreground backdrop-blur">
                  <CalendarDays className="size-3" />
                  {todayCount} {labels.classesToday}
                </span>
              </div>

              <h1 className="mt-3 text-2xl font-semibold leading-tight tracking-tight sm:text-[2rem]">
                {greeting}
                {firstName ? (
                  <>
                    , <span className="text-gradient">{firstName}</span>
                  </>
                ) : null}
              </h1>
              <p className="mt-1.5 max-w-lg text-sm text-muted-foreground">
                {subtitle}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2">
                <Button asChild className="h-9 rounded-xl">
                  <Link href="/dashboard/tasks">
                    <Plus className="size-4" />
                    {labels.newTask}
                  </Link>
                </Button>
                <Button asChild variant="outline" className="h-9 rounded-xl bg-background/60">
                  <Link href="/dashboard/schedule">
                    <CalendarDays className="size-4" />
                    {labels.viewSchedule}
                  </Link>
                </Button>
              </div>
            </TiltLayer>

            <TiltLayer depth={62} className="relative">
              <motion.div
                initial={reduced ? false : { opacity: 0, y: 18, rotateX: -8 }}
                animate={{ opacity: 1, y: 0, rotateX: 0 }}
                transition={{ duration: 0.6, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
                className="relative"
              >
                <div
                  aria-hidden
                  className="absolute inset-x-3 -bottom-2 h-full rounded-2xl border border-border/50 bg-card/40"
                  style={{ transform: "translateZ(-28px) rotate(-1.6deg)" }}
                />
                <div className="relative rounded-2xl border border-border/70 bg-card/85 p-4 shadow-soft backdrop-blur-xl">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                      <Sparkles className="size-3.5 text-primary" />
                      {labels.nextClass}
                    </span>
                    {nextClass ? (
                      <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
                        {nextClass.minutesUntil <= 0 ? labels.liveNow : `${nextClass.minutesUntil} ${labels.minutes}`}
                      </span>
                    ) : null}
                  </div>

                  {nextClass ? (
                    <div className="mt-3 flex items-center gap-3">
                      <CountdownRing minutesUntil={nextClass.minutesUntil} />
                      <div className="min-w-0">
                        <p className="text-xl font-semibold tabular-nums tracking-tight">
                          {formatClock(nextClass.startTime, timeFormat, locale)}
                        </p>
                        <p className="truncate text-sm font-medium">{nextClass.title}</p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {nextClass.code}
                          {nextClass.room ? ` · ${nextClass.room}` : ""}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 flex items-center gap-3">
                      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-success/10 text-success">
                        <CheckCircle2 className="size-5" />
                      </span>
                      <p className="text-sm text-muted-foreground">{labels.noMoreClasses}</p>
                    </div>
                  )}

                  <div className="mt-4 grid grid-cols-3 gap-2 border-t border-border/60 pt-3 text-center">
                    <div>
                      <p className="text-sm font-semibold tabular-nums">{stats.dueThisWeek}</p>
                      <p className="truncate text-[10px] text-muted-foreground">{labels.dueSoon}</p>
                    </div>
                    <div>
                      <p className="text-sm font-semibold tabular-nums">{stats.completed}</p>
                      <p className="truncate text-[10px] text-muted-foreground">{labels.completedTasks}</p>
                    </div>
                    <div>
                      <p className="text-sm font-semibold tabular-nums">
                        {stats.gpa === null ? "—" : stats.gpa.toFixed(2)}
                      </p>
                      <p className="truncate text-[10px] text-muted-foreground">{labels.currentGpa}</p>
                    </div>
                  </div>
                </div>

              </motion.div>
            </TiltLayer>
          </div>

          {marquee.length > 0 ? (
            <Marquee
              items={marquee}
              className="mt-6 border-t border-border/60 pt-3"
              duration={42}
            />
          ) : null}
        </div>
      </div>
    </TiltCard>
  );
}
