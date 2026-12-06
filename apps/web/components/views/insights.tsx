"use client";

import { useMemo, useState } from "react";
import { focusMinutesByDay, focusTotals, habitRates, plannedVsDone, tasksCompletedByDay, windowDates, type DayValue } from "@lifeos/domain";
import { formatDateShort, formatWeekday, pct } from "@/lib/format";
import { useToday } from "@/lib/hooks";
import { useData } from "@/lib/store";
import { AnimatedNumber, Card, EmptyState, PageHeader, Segmented, cx } from "../ui";
import Counter from "@/components/bits/Counter";

type Range = "7" | "30";

/** A clean axis maximum at or above the largest value, even so the middle tick is a whole number. */
function niceMax(v: number): number {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 3, 4, 6, 8, 10].map((m) => m * p).find((m) => m >= v)!;
}

/**
 * One series of daily columns (dataviz skill: marks-and-anatomy). Columns at most 24px wide with a
 * 4px rounded top, square on the baseline; neutral steps with only today in the accent; hairline
 * gridlines at three clean ticks; mono axis labels in text tokens. Each column is its own hover and
 * keyboard target with a tooltip (value first, then the date); the table under it holds every value.
 */
function ColumnChart({ values, unit, label, height = 176 }: { values: DayValue[]; unit: string; label: string; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const top = niceMax(Math.max(0, ...values.map((v) => v.value)));
  const ticks = [top, top / 2, 0];
  const n = values.length;
  const last = n - 1;
  const step = n > 10 ? 5 : 1;
  return (
    <figure>
      <div className="flex gap-3">
        {/* y axis: three clean ticks */}
        <div className="relative w-8 shrink-0 font-mono text-[11px] text-ink-3" style={{ height }} aria-hidden>
          {ticks.map((t, i) => (
            <span key={t} className="absolute right-0 -translate-y-1/2 tabular" style={{ top: `${(i / 2) * 100}%` }}>
              {Number.isInteger(t) ? t : t.toFixed(1)}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative" style={{ height }}>
            {ticks.map((t, i) => (
              <span key={t} aria-hidden className={cx("absolute inset-x-0 h-px", i === 2 ? "bg-line-strong" : "bg-line")} style={{ top: `${(i / 2) * 100}%` }} />
            ))}
            <div className="absolute inset-0 flex items-end">
              {values.map((v, i) => {
                const h = (v.value / top) * 100;
                const isLast = i === last;
                return (
                  <div
                    key={v.date}
                    tabIndex={0}
                    role="img"
                    aria-label={`${formatDateShort(v.date)}: ${v.value} ${unit}`}
                    onPointerEnter={() => setHover(i)}
                    onPointerLeave={() => setHover(null)}
                    onFocus={() => setHover(i)}
                    onBlur={() => setHover(null)}
                    className="group relative flex h-full flex-1 items-end justify-center outline-none"
                  >
                    <div
                      className={cx(
                        "w-full max-w-6 rounded-t-[4px] transition-[height,background-color] duration-300 ease-[var(--ease-soft)]",
                        isLast ? "bg-accent" : hover === i ? "bg-ink/30" : "bg-ink/[0.14]",
                        "mx-px group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-accent",
                      )}
                      style={{ height: v.value ? `${h}%` : 0 }}
                    />
                    {/* the one direct label: today's value on its cap */}
                    {isLast && v.value ? (
                      <span aria-hidden className="absolute -translate-y-full pb-1 font-mono text-[11px] text-ink tabular" style={{ bottom: `${h}%` }}>
                        {v.value}
                      </span>
                    ) : null}
                    {hover === i ? (
                      <span aria-hidden className="pointer-events-none absolute bottom-full z-10 mb-2 rounded-lg border border-line bg-panel px-2.5 py-1.5 text-left whitespace-nowrap shadow-[var(--shadow-lift)]">
                        <span className="block text-[13px] font-medium text-ink tabular">
                          {v.value} {unit}
                        </span>
                        <span className="block text-[11px] text-ink-3">{formatDateShort(v.date)}</span>
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
          <div className="mt-2 flex" aria-hidden>
            {values.map((v, i) => (
              <div key={v.date} className="flex-1 text-center font-mono text-[11px] text-ink-3">
                {n > 10 ? (i % step === 0 || i === last ? formatDateShort(v.date).split(" ")[1] : "") : formatWeekday(v.date, "short")}
              </div>
            ))}
          </div>
        </div>
      </div>
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>
          {values.map((v) => (
            <tr key={v.date}>
              <th scope="row">{formatDateShort(v.date)}</th>
              <td>
                {v.value} {unit}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

function Definition({ children }: { children: React.ReactNode }) {
  return <p className="mt-4 border-t border-line pt-3 text-[12px] leading-relaxed text-ink-3">{children}</p>;
}

export function InsightsView() {
  const data = useData();
  const { today, tz } = useToday();
  const [range, setRange] = useState<Range>("7");
  const dates = useMemo(() => windowDates(today, Number(range)), [today, range]);
  const windowLabel = `${formatDateShort(dates[0]!)} – ${formatDateShort(dates[dates.length - 1]!)}`;

  const focus = useMemo(() => focusMinutesByDay(data.focusSessions, dates, tz), [data.focusSessions, dates, tz]);
  const totals = useMemo(() => focusTotals(data.focusSessions, dates, tz), [data.focusSessions, dates, tz]);
  const completed = useMemo(() => tasksCompletedByDay(data.tasks, dates, tz), [data.tasks, dates, tz]);
  const pvd = useMemo(() => plannedVsDone(data.tasks, dates), [data.tasks, dates]);
  const habits = useMemo(() => habitRates(data.habits, data.habitEntries, dates, today), [data.habits, data.habitEntries, dates, today]);
  const completedTotal = completed.reduce((n, d) => n + d.value, 0);

  return (
    <div>
      <PageHeader
        title="Insights"
        subtitle={`${windowLabel} · calculated from your saved records in ${tz.replace(/_/g, " ")}`}
        actions={<Segmented<Range> label="Date range" value={range} onChange={setRange} options={[{ value: "7", label: "7 days" }, { value: "30", label: "30 days" }]} />}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Focus time", text: totals.activeMinutes ? `${Math.floor(totals.activeMinutes / 60)}h ${totals.activeMinutes % 60}m` : "0m" },
          { label: "Sessions", num: totals.sessions, hint: totals.sessions ? `${totals.completed} completed` : undefined },
          { label: "Tasks completed", num: completedTotal },
          pvd.planned
            ? { label: "Planned → done", num: Math.round((pvd.done / pvd.planned) * 100), suffix: "%", hint: `${pvd.done} of ${pvd.planned}` }
            : { label: "Planned → done", text: "—", hint: "nothing planned" },
        ].map(({ label, text, num, suffix, hint }) => (
          <Card key={label} className="p-4">
            <div className="text-xs text-ink-3">{label}</div>
            <div className="mt-1 font-[family-name:var(--font-display)] text-[28px] font-medium tracking-tight tabular">
              {/* Whole numbers roll like an odometer (React Bits Counter); mixed text keeps the slide-in. */}
              {num !== undefined ? <Counter value={num} suffix={suffix} fontSize="1em" fontWeight={900} textColor="#1d1a16" stagger={0.04} /> : <AnimatedNumber value={text ?? ""} />}
            </div>
            {hint ? <div className="text-xs text-ink-3">{hint}</div> : null}
          </Card>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card aria-labelledby="focus-chart" className="lg:col-span-2">
          <h2 id="focus-chart" className="mb-5 text-[15px] font-medium text-ink">
            Focus minutes per day
          </h2>
          {totals.sessions ? <ColumnChart values={focus} unit="min" label="Focus minutes per day" height={224} /> : <EmptyState title="No focus sessions in this window">Sessions you complete, end or interrupt appear here.</EmptyState>}
          <Definition>Active focus time of saved sessions, by the day each session started. Paused time and breaks are excluded.{totals.averageMinutes !== null ? ` Average session: ${totals.averageMinutes} min.` : ""}</Definition>
        </Card>

        <Card aria-labelledby="tasks-chart">
          <h2 id="tasks-chart" className="mb-5 text-[15px] font-medium text-ink">
            Tasks completed per day
          </h2>
          {completedTotal ? <ColumnChart values={completed} unit="tasks" label="Tasks completed per day" height={144} /> : <EmptyState title="No tasks completed in this window" />}
          <Definition>Tasks marked done on each day. A task reopened later no longer counts.</Definition>
        </Card>

        <Card aria-labelledby="habit-rates">
          <h2 id="habit-rates" className="mb-5 text-[15px] font-medium text-ink">
            Habit completion
          </h2>
          {habits.length ? (
            // A ranked list with thin bars: a second view of different kind, smaller than the main chart.
            <ul className="flex flex-col gap-4">
              {[...habits]
                .sort((x, y) => (y.rate.ratio ?? -1) - (x.rate.ratio ?? -1))
                .map(({ habit, rate }) => (
                  <li key={habit.id}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[14px]">
                      <span className="truncate text-ink">{habit.title}</span>
                      <span className="shrink-0 font-mono text-[12px] text-ink-3 tabular">{rate.due ? `${pct(rate.ratio)} · ${rate.completed} of ${rate.due} days` : "not due"}</span>
                    </div>
                    <div role="progressbar" aria-label={`${habit.title} completion rate`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((rate.ratio ?? 0) * 100)} className="h-1.5 rounded-full bg-ink/[0.06]">
                      <div className="h-full rounded-full bg-ink-2 transition-[width] duration-500 ease-[var(--ease-soft)]" style={{ width: `${(rate.ratio ?? 0) * 100}%` }} />
                    </div>
                  </li>
                ))}
            </ul>
          ) : (
            <EmptyState title="No active habits" />
          )}
          <Definition>Completed due days ÷ due days in the window. Unscheduled and paused days aren&apos;t due; today counts only once it&apos;s done.</Definition>
        </Card>
      </div>
    </div>
  );
}
