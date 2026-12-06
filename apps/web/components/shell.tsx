"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MotionConfig } from "motion/react";
import { CalendarDays, ChartColumn, HardDrive, Plus, Repeat, LayoutTemplate, Settings, Sun, Target, Timer, TriangleAlert, WifiOff } from "lucide-react";
import { blockingDesired, blockingUntil, remainingMs } from "@lifeos/domain";
import { reconcileFocus } from "@/lib/actions";
import { formatCountdown, formatDateLong } from "@/lib/format";
import { isTyping, useNow, useOnline, useToday } from "@/lib/hooks";
import { describeExtError, extensionConnection, sendToExtension } from "@/lib/integrations";
import { hydrate, resetLoadError, useStore } from "@/lib/store";
import { QuickCapture } from "./tasks";
import { Toaster } from "./toast";
import { Button, Kbd, Skeleton, cx } from "./ui";

const NAV = [
  { href: "/today", label: "Today", icon: Sun },
  { href: "/plan", label: "Plan", icon: CalendarDays },
  { href: "/habits", label: "Habits", icon: Repeat },
  { href: "/goals", label: "Goals", icon: Target },
  { href: "/studio", label: "Studio", icon: LayoutTemplate },
  { href: "/focus", label: "Focus", icon: Timer },
  { href: "/insights", label: "Insights", icon: ChartColumn },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

const PHASE_LABEL = { focus: "Focus", break: "Break", ready: "Ready" } as const;

/** Keeps the persisted focus run current, updates the tab title and announces phase changes. */
function FocusEngine() {
  const { status, data } = useStore();
  const run = data.activeRun;
  const now = useNow(run ? 1000 : 60_000);
  const [announcement, setAnnouncement] = useState("");
  const lastPhase = useRef<string | null>(null);

  useEffect(() => {
    if (status !== "ready" || !run) return;
    reconcileFocus();
    const id = window.setInterval(() => reconcileFocus(), 1000);
    const onVis = () => document.visibilityState === "visible" && reconcileFocus();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [status, run]);

  useEffect(() => {
    const phase = run ? run.phase : null;
    if (lastPhase.current !== null && phase !== lastPhase.current) {
      setAnnouncement(
        phase === "break" ? "Focus complete. Break started." : phase === "ready" ? "Break finished. Ready for the next focus." : phase === "focus" ? "Focus started." : "Focus session ended.",
      );
    }
    lastPhase.current = phase;
  }, [run]);

  useEffect(() => {
    if (!run) {
      if (document.title.includes("·")) document.title = "LifeOS";
      return;
    }
    document.title = run.phase === "ready" ? "Ready · LifeOS" : `${formatCountdown(remainingMs(run, now))} · ${PHASE_LABEL[run.phase]}${run.runningSince === null ? " (paused)" : ""} — LifeOS`;
  }, [run, now]);

  return (
    <div aria-live="assertive" className="sr-only">
      {announcement}
    </div>
  );
}

/** Pushes the desired block state to a paired browser extension and records what it reports. */
function ExtensionSync() {
  const { status, data } = useStore();
  const pairing = data.settings.extension;
  const run = data.activeRun;
  const breakBlocking = data.settings.focus.breakBlocking;
  const list = run?.blocklistId ? data.blocklists.find((b) => b.id === run.blocklistId) : undefined;
  // `tick` renews the lease every minute.
  const tick = useNow(60_000);
  const lastSent = useRef("");
  const sendSeq = useRef(0);

  useEffect(() => {
    if (status !== "ready") return;
    if (!pairing) {
      extensionConnection.set({ kind: "not_configured" });
      return;
    }
    // Computed here (not during render) so `until` always uses the real current time.
    const now = Date.now();
    const blocking = blockingDesired(run, breakBlocking) && !!list && list.domains.length > 0;
    const desired = {
      sessionId: run?.id ?? null,
      blocking,
      domains: blocking && list ? list.domains : [],
      until: blocking && run ? blockingUntil(run, now, breakBlocking) : now,
    };
    const key = `${pairing.extensionId}|${pairing.secret}|${desired.sessionId}|${desired.blocking}|${desired.domains.join(",")}|${Math.round(desired.until / 60_000)}|${tick}`;
    if (key === lastSent.current) return;
    lastSent.current = key;
    // Only the newest request's reply may update the status.
    const seq = ++sendSeq.current;
    sendToExtension(pairing.extensionId, { type: "state", secret: pairing.secret, state: desired })
      .then((resp) => {
        if (seq !== sendSeq.current) return;
        if (resp.ok && resp.type === "status") extensionConnection.set({ kind: "connected", status: resp.status, checkedAt: Date.now() });
        else if (!resp.ok && (resp.error === "bad_secret" || resp.error === "not_paired")) extensionConnection.set({ kind: "pairing_lost" });
        else if (!resp.ok) extensionConnection.set({ kind: "error", detail: describeExtError(resp.error) });
      })
      .catch((e: Error) => seq === sendSeq.current && extensionConnection.set({ kind: "not_detected", detail: e.message }));
  }, [status, pairing, run, list, breakBlocking, tick]);

  return null;
}

function FocusChip() {
  const { data } = useStore();
  const run = data.activeRun;
  const now = useNow(run ? 1000 : 60_000);
  if (!run) return null;
  const color = run.phase === "focus" ? "text-amber border-amber/30 bg-amber/10" : run.phase === "break" ? "text-sky border-sky/30 bg-sky/10" : "text-sage border-sage/30 bg-sage/10";
  return (
    <Link href="/focus" className={cx("inline-flex h-8 items-center gap-2 rounded-lg border px-2.5 text-[13px] font-medium tabular", color)}>
      <Timer size={14} aria-hidden />
      <span>{PHASE_LABEL[run.phase]}</span>
      {run.phase !== "ready" ? <span className="font-mono">{formatCountdown(remainingMs(run, now))}</span> : null}
      {run.runningSince === null && run.phase !== "ready" ? <span className="text-ink-3">paused</span> : null}
    </Link>
  );
}

function StatusPills() {
  const online = useOnline();
  return (
    <div className="flex items-center gap-2">
      {!online ? (
        <span className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-2.5 text-xs text-ink-2" role="status">
          <WifiOff size={14} strokeWidth={1.75} aria-hidden /> Offline, your local plan still works
        </span>
      ) : null}
    </div>
  );
}

/** The landing page's ring mark: the product's one logo. */
function Mark({ size = 20 }: { size?: number }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width={size} height={size} className="shrink-0 text-accent">
      <path fill="currentColor" fillRule="evenodd" d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 5.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9z" />
    </svg>
  );
}

function Sidebar({ pathname }: { pathname: string }) {
  return (
    <nav aria-label="Main" className="recede glass sticky top-0 hidden h-dvh w-[248px] shrink-0 flex-col border-r border-line px-3 py-5 lg:flex">
      {/* A plain link: the landing page is a static page outside the app router (public/index.html). */}
      <a href={`${process.env.NEXT_PUBLIC_BASE_PATH}/`} className="mb-6 flex h-9 items-center gap-2.5 rounded-lg px-2.5 transition-colors hover:bg-hover" title="LifeOS home">
        <Mark />
        <span className="font-[family-name:var(--font-display)] text-[18px] font-medium tracking-[-0.01em]">LifeOS</span>
      </a>
      <ul className="flex flex-col gap-0.5">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[14px] transition-colors",
                  active ? "bg-raised font-medium text-ink" : "text-ink-2 hover:bg-hover hover:text-ink",
                )}
              >
                <Icon size={16} strokeWidth={1.75} className={active ? "text-ink" : "text-ink-3"} aria-hidden />
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="mt-auto px-2.5 text-[13px] leading-5 text-ink-3">
        <div className="mb-1 flex items-center gap-1.5 font-medium text-ink-2">
          <HardDrive size={14} strokeWidth={1.75} aria-hidden /> Local mode
        </div>
        Your plan is stored in this browser only.{" "}
        <Link href="/settings#data" className="text-ink underline decoration-line-strong underline-offset-2 hover:decoration-ink">
          Export
        </Link>
      </div>
    </nav>
  );
}

function MobileNav({ pathname }: { pathname: string }) {
  return (
    <nav aria-label="Main" className="recede glass fixed inset-x-0 bottom-0 z-40 border-t border-line pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="grid grid-cols-8">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = pathname.startsWith(href);
          return (
            <li key={href}>
              <Link href={href} aria-current={active ? "page" : undefined} className={cx("flex h-14 flex-col items-center justify-center gap-1 text-[11px]", active ? "font-medium text-ink" : "text-ink-3")}>
                <span className={cx("grid h-7 w-10 place-items-center rounded-lg", active && "bg-raised")}>
                  <Icon size={17} strokeWidth={1.75} aria-hidden />
                </span>
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function LoadingView() {
  return (
    <div aria-busy="true" aria-label="Loading your planner" className="flex flex-col gap-4">
      <Skeleton className="h-9 w-64" />
      <Skeleton className="h-4 w-40" />
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        <Skeleton className="h-36" />
        <Skeleton className="h-36" />
        <Skeleton className="h-36" />
      </div>
      <Skeleton className="h-64" />
    </div>
  );
}

function LoadErrorView({ message }: { message: string }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <div role="alert" className="mx-auto mt-16 max-w-lg rounded-2xl border border-rose/30 bg-rose/5 p-6">
      <h1 className="flex items-center gap-2 text-lg font-semibold text-rose">
        <TriangleAlert size={18} aria-hidden /> LifeOS couldn&apos;t read your saved data
      </h1>
      <p className="mt-2 text-sm text-ink-2">{message}</p>
      <p className="mt-2 text-sm text-ink-3">Nothing has been changed or deleted. Try again first; if it keeps failing, you can start fresh (this erases the unreadable data in this browser).</p>
      <div className="mt-5 flex gap-2">
        <Button variant="primary" onClick={() => hydrate()}>
          Try again
        </Button>
        <Button variant="danger" onClick={() => (confirm ? resetLoadError() : setConfirm(true))}>
          {confirm ? "Erase and start fresh" : "Start fresh…"}
        </Button>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/today";
  const { status, loadError, saveError } = useStore();
  const { today, tz } = useToday();
  const [capture, setCapture] = useState(false);

  useEffect(() => {
    hydrate();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "n" && !e.metaKey && !e.ctrlKey && !e.altKey && !isTyping(e.target) && !document.querySelector("dialog[open]")) {
        e.preventDefault();
        setCapture(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <a href="#main" className="sr-only z-50 rounded-lg bg-ink px-3 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Skip to content
      </a>
      <div className="flex min-h-dvh">
        <Sidebar pathname={pathname} />
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="glass sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-line px-4 sm:px-6 lg:px-10">
            <div className="flex min-w-0 items-center gap-3">
              <span className="truncate text-[13px] text-ink-3">{status === "ready" ? `${formatDateLong(today)} · ${tz.replace(/_/g, " ")}` : " "}</span>
            </div>
            <div className="flex items-center gap-2">
              <StatusPills />
              <FocusChip />
              <Button variant="primary" size="sm" onClick={() => setCapture(true)} disabled={status !== "ready"} aria-keyshortcuts="n">
                <Plus size={15} aria-hidden /> <span className="hidden sm:inline">Add task</span>
                <span className="hidden lg:inline">
                  <Kbd>N</Kbd>
                </span>
              </Button>
            </div>
          </header>
          {saveError ? (
            <div role="alert" className="border-b border-rose/30 bg-rose/10 px-4 py-2.5 text-[13px] text-rose sm:px-6 lg:px-10">
              <TriangleAlert size={14} className="mr-1.5 inline" aria-hidden />
              {saveError}{" "}
              <Link href="/settings#data" className="underline">
                Export now
              </Link>
            </div>
          ) : null}
          <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1240px] flex-1 px-4 pt-6 pb-28 outline-none sm:px-6 lg:px-10 lg:pt-9 lg:pb-16">
            {status === "loading" ? <LoadingView /> : status === "error" ? <LoadErrorView message={loadError ?? "Unknown error."} /> : children}
          </main>
        </div>
      </div>
      <MobileNav pathname={pathname} />
      {status === "ready" ? (
        <>
          <FocusEngine />
          <ExtensionSync />
          <QuickCapture open={capture} onClose={() => setCapture(false)} today={today} />
        </>
      ) : null}
      <Toaster />
    </MotionConfig>
  );
}
