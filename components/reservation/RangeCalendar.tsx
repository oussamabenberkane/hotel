"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
} from "react";
import { reservationPage } from "@/content/booking";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/ui/icons";
import {
  blockedRunEnd,
  firstBlockedNight,
  isBlockedDate,
  type BlockedRange,
} from "@/lib/availability";
import {
  addDays,
  addMonths,
  daysInMonth,
  formatDayMonth,
  formatLong,
  formatMonth,
  formatShort,
  parseISO,
  startOfMonth,
  toISO,
  weekdayIndex,
} from "@/lib/dates";
import { MAX_NIGHTS, nightsBetween } from "@/lib/validation/booking";

const copy = reservationPage.calendar;

export type DateRange = { checkIn: string; checkOut: string };

type Props = {
  value: DateRange;
  onChange: (range: DateRange) => void;
  blocked: readonly BlockedRange[];
  /** Today in the hotel's time zone (YYYY-MM-DD). */
  today: string;
  /** Last date visitors can pick. */
  maxDate: string;
  /** True when blocked dates could not be loaded. */
  degraded: boolean;
  error?: string;
};

type DayInfo = {
  disabled: boolean;
  state: "open" | "past" | "blocked" | "dim";
  status: string;
  notice: string;
};

const QUICK_NIGHTS = [1, 2, 3, 5, 7] as const;

const OPEN: DayInfo = { disabled: false, state: "open", status: copy.status.available, notice: "" };

const subscribeDesktop = (notify: () => void) => {
  const query = window.matchMedia("(min-width: 1024px)");
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};

/** Two months from `lg`, one below. The second month is always in the DOM, hidden by CSS. */
function useVisibleMonths(): 1 | 2 {
  const desktop = useSyncExternalStore(
    subscribeDesktop,
    () => window.matchMedia("(min-width: 1024px)").matches,
    () => false,
  );
  return desktop ? 2 : 1;
}

export function RangeCalendar({
  value,
  onChange,
  blocked,
  today,
  maxDate,
  degraded,
  error,
}: Props) {
  const { checkIn, checkOut } = value;
  const columns = useVisibleMonths();
  const rootRef = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef(false);

  const minMonth = startOfMonth(today);
  const maxMonth = startOfMonth(maxDate);

  const [viewMonth, setViewMonth] = useState(() => startOfMonth(checkIn || today));
  const [focusDate, setFocusDate] = useState(checkIn || today);
  const [hover, setHover] = useState("");
  const [notice, setNotice] = useState("");
  const [tide, setTide] = useState(false);
  const [ripple, setRipple] = useState("");
  const [slide, setSlide] = useState<"" | "next" | "prev">("");

  const maxView = columns === 2 ? addMonths(maxMonth, -1) : maxMonth;
  const view = viewMonth < minMonth ? minMonth : viewMonth > maxView ? maxView : viewMonth;
  const months = [view, addMonths(view, 1)];
  const visibleEnd = addMonths(view, columns);
  const tabDate = focusDate >= view && focusDate < visibleEnd ? focusDate : view;

  const selectingEnd = checkIn !== "" && checkOut === "";

  /** Rows needed by the months on screen, so short months do not leave an empty row. */
  const weeks = Math.max(
    ...months
      .slice(0, columns)
      .map((month) => Math.ceil((weekdayIndex(month) + daysInMonth(month)) / 7)),
  );

  /** What a visitor can do with a date, and how to say so. */
  function info(date: string): DayInfo {
    if (date < today) {
      return {
        disabled: true,
        state: "past",
        status: copy.status.past,
        notice: copy.notices.past,
      };
    }
    if (date > maxDate) {
      return {
        disabled: true,
        state: "dim",
        status: copy.status.tooFar,
        notice: copy.notices.tooFar,
      };
    }
    const isBlocked = isBlockedDate(date, blocked);
    const blockedInfo: DayInfo = {
      disabled: true,
      state: "blocked",
      status: copy.status.unavailable,
      notice: copy.notices.blocked,
    };

    if (selectingEnd && date > checkIn) {
      if (nightsBetween(checkIn, date) > MAX_NIGHTS) {
        return {
          disabled: true,
          state: "dim",
          status: copy.status.tooLong,
          notice: copy.notices.tooLong(MAX_NIGHTS),
        };
      }
      const night = firstBlockedNight(checkIn, date, blocked);
      if (night) {
        return {
          disabled: true,
          state: isBlocked ? "blocked" : "dim",
          status: isBlocked ? copy.status.unavailable : copy.status.crossing,
          notice: copy.notices.crossing(
            formatDayMonth(night),
            formatDayMonth(blockedRunEnd(night, blocked)),
            formatDayMonth(night),
          ),
        };
      }
      // Leaving on the morning of a blocked day is fine.
      if (isBlocked) {
        return {
          disabled: false,
          state: "blocked",
          status: copy.status.unavailableDeparture,
          notice: "",
        };
      }
      return OPEN;
    }

    // Boundaries of a finished stay can always be clicked to reset them.
    if (!selectingEnd && checkIn && (date === checkIn || date === checkOut)) return OPEN;
    if (selectingEnd && date === checkIn) return OPEN;

    return isBlocked ? blockedInfo : OPEN;
  }

  /** Finish a stay and let the tide roll across it. */
  function commit(from: string, to: string) {
    onChange({ checkIn: from, checkOut: to });
    setTide(true);
    window.setTimeout(() => setTide(false), 1200);
  }

  function select(date: string) {
    const day = info(date);
    setFocusDate(date);
    if (day.disabled) {
      setNotice(day.notice);
      return;
    }
    setNotice("");
    setTide(false);
    setRipple(date);
    window.setTimeout(() => setRipple(""), 650);

    if (checkIn && checkOut) {
      if (date === checkIn) onChange({ checkIn: "", checkOut: "" });
      else if (date === checkOut) onChange({ checkIn, checkOut: "" });
      else onChange({ checkIn: date, checkOut: "" });
    } else if (checkIn) {
      if (date === checkIn) onChange({ checkIn: "", checkOut: "" });
      else if (date < checkIn) onChange({ checkIn: date, checkOut: "" });
      else commit(checkIn, date);
    } else {
      onChange({ checkIn: date, checkOut: "" });
    }
  }

  function showMonth(first: string) {
    const next = first < minMonth ? minMonth : first > maxView ? maxView : first;
    if (next === view) return;
    setSlide(next > view ? "next" : "prev");
    setViewMonth(next);
  }

  function moveFocus(target: string) {
    const clamped = target < minMonth ? minMonth : target > maxDate ? maxDate : target;
    const first = startOfMonth(clamped);
    if (first < view) showMonth(first);
    else if (first > addMonths(view, columns - 1)) showMonth(addMonths(first, 1 - columns));
    setFocusDate(clamped);
    pendingFocus.current = true;
    setHover("");
    setNotice(info(clamped).notice);
  }

  function shiftMonths(date: string, months: number): string {
    const { y, m, d } = parseISO(date);
    const first = toISO(y, m + months, 1);
    return toISO(y, m + months, Math.min(d, daysInMonth(first)));
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, date: string) {
    const steps: Record<string, string> = {
      ArrowLeft: addDays(date, -1),
      ArrowRight: addDays(date, 1),
      ArrowUp: addDays(date, -7),
      ArrowDown: addDays(date, 7),
      Home: addDays(date, -weekdayIndex(date)),
      End: addDays(date, 6 - weekdayIndex(date)),
      PageUp: shiftMonths(date, event.shiftKey ? -12 : -1),
      PageDown: shiftMonths(date, event.shiftKey ? 12 : 1),
    };
    const target = steps[event.key];
    if (!target) return;
    event.preventDefault();
    moveFocus(target);
  }

  useEffect(() => {
    if (!pendingFocus.current) return;
    pendingFocus.current = false;
    rootRef.current?.querySelector<HTMLElement>(`[data-date="${focusDate}"]`)?.focus();
  });

  const previewEnd = selectingEnd && hover && hover > checkIn && !info(hover).disabled ? hover : "";
  const rangeEnd = checkOut || previewEnd;
  const nights = checkIn && checkOut ? nightsBetween(checkIn, checkOut) : 0;

  /** Nights that can be chosen in one tap once an arrival is set. */
  const quickNights = checkIn
    ? QUICK_NIGHTS.map((n) => {
        const end = addDays(checkIn, n);
        const ok = end <= maxDate && !firstBlockedNight(checkIn, end, blocked);
        return { n, end, ok };
      })
    : [];

  const weekend = useMemo(() => {
    const friday = addDays(today, (4 - weekdayIndex(today) + 7) % 7);
    const sunday = addDays(friday, 2);
    const ok = sunday <= maxDate && !firstBlockedNight(friday, sunday, blocked);
    return ok ? { friday, sunday } : null;
  }, [today, maxDate, blocked]);

  function pickWeekend() {
    if (!weekend) return;
    setNotice("");
    setFocusDate(weekend.friday);
    showMonth(startOfMonth(weekend.friday));
    commit(weekend.friday, weekend.sunday);
  }

  const hint = useMemo(() => {
    if (!checkIn) return copy.hints.pickArrival;
    if (!checkOut) return copy.hints.pickDeparture(formatLong(checkIn));
    return copy.hints.done(
      reservationPage.nights(nights),
      formatDayMonth(checkIn),
      formatDayMonth(checkOut),
    );
  }, [checkIn, checkOut, nights]);

  return (
    <div
      ref={rootRef}
      className="cal-root relative flex h-full flex-col"
      style={{ "--cal-weeks": weeks } as React.CSSProperties}
      onMouseLeave={() => setHover("")}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setHover("");
      }}
    >
      <div className="relative">
        <button
          type="button"
          aria-label={copy.prevMonth}
          aria-disabled={view <= minMonth}
          onClick={() => view > minMonth && showMonth(addMonths(view, -1))}
          className="cal-nav group text-accent-800 bg-primary-50 hover:bg-primary-100 aria-disabled:hover:bg-primary-50 absolute top-0 left-0 z-10 grid size-11 cursor-pointer place-items-center transition-colors duration-200 aria-disabled:cursor-not-allowed aria-disabled:opacity-35"
        >
          <ChevronLeftIcon className="size-5 transition-transform duration-200 group-hover:-translate-x-0.5 group-aria-disabled:translate-x-0" />
        </button>
        <button
          type="button"
          aria-label={copy.nextMonth}
          aria-disabled={view >= maxView}
          onClick={() => view < maxView && showMonth(addMonths(view, 1))}
          className="cal-nav group text-accent-800 bg-primary-50 hover:bg-primary-100 aria-disabled:hover:bg-primary-50 absolute top-0 right-0 z-10 grid size-11 cursor-pointer place-items-center transition-colors duration-200 aria-disabled:cursor-not-allowed aria-disabled:opacity-35"
        >
          <ChevronRightIcon className="size-5 transition-transform duration-200 group-hover:translate-x-0.5 group-aria-disabled:translate-x-0" />
        </button>

        <div
          key={view}
          className="cal-slide grid min-w-0 gap-x-10 lg:grid-cols-2"
          data-dir={slide || undefined}
        >
          {months.map((month, index) => (
            <Month
              key={month}
              month={month}
              hiddenBelowLg={index === 1}
              weeks={weeks}
              today={today}
              tabDate={tabDate}
              checkIn={checkIn}
              checkOut={checkOut}
              rangeEnd={rangeEnd}
              preview={!checkOut && previewEnd !== ""}
              tide={tide}
              ripple={ripple}
              info={info}
              onSelect={select}
              onKeyDown={onKeyDown}
              onHover={(date) => {
                setHover(date);
                const day = info(date);
                setNotice(day.disabled ? day.notice : "");
              }}
              onFocusDate={(date) => {
                setFocusDate(date);
                setHover(date);
              }}
            />
          ))}
        </div>
      </div>

      <div className="pt-3">
        <div className="min-h-[3.75rem]">
          <p aria-live="polite" className="font-display text-accent-800 text-xl leading-snug">
            <span
              key={notice || hint}
              className={`cal-hint block ${notice ? "font-semibold text-[#912018]" : ""}`}
            >
              {notice || hint}
            </span>
          </p>
          {error ? (
            <p
              id="res-calendar-error"
              role="alert"
              className="mt-1 text-sm font-medium text-[#b42318]"
            >
              {error}
            </p>
          ) : null}
          {degraded ? (
            <p className="bg-sand-100 text-ink mt-1 px-3 py-2 text-sm">{copy.degraded}</p>
          ) : null}
        </div>

        <div role="group" aria-label={copy.quick.label} className="mt-2 flex flex-wrap gap-2">
          {checkIn ? (
            quickNights.map(({ n, end, ok }) => (
              <button
                key={n}
                type="button"
                disabled={!ok}
                aria-pressed={checkOut === end}
                onClick={() => commit(checkIn, end)}
                className="cal-chip"
              >
                {reservationPage.nights(n)}
              </button>
            ))
          ) : weekend ? (
            <button
              type="button"
              onClick={pickWeekend}
              aria-label={`${copy.quick.weekend}, du ${formatDayMonth(weekend.friday)} au ${formatDayMonth(weekend.sunday)}`}
              className="cal-chip"
            >
              {copy.quick.weekend}
              <span className="text-ink-muted ml-1.5 font-normal">
                {formatShort(weekend.friday)} – {formatShort(weekend.sunday)}
              </span>
            </button>
          ) : null}
        </div>
      </div>

      <ul className="text-ink-muted mt-auto flex flex-wrap items-center gap-x-5 gap-y-1 pt-3 text-sm">
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="border-sand-300 size-4 border bg-white" />
          {copy.legend.available}
        </li>
        <li className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="bg-sand-100 size-4 bg-[repeating-linear-gradient(135deg,transparent_0_3px,rgb(179_150_98/0.5)_3px_4px)]"
          />
          {copy.legend.unavailable}
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="bg-accent-800 size-4" />
          <span aria-hidden="true" className="bg-primary-100 -ml-3.5 h-4 w-6" />
          {copy.legend.stay}
        </li>
      </ul>
      <p className="sr-only">{copy.help}</p>
      <p aria-live="polite" className="sr-only">
        {formatMonth(view)}
      </p>
    </div>
  );
}

type MonthProps = {
  month: string;
  hiddenBelowLg: boolean;
  weeks: number;
  today: string;
  tabDate: string;
  checkIn: string;
  checkOut: string;
  rangeEnd: string;
  preview: boolean;
  tide: boolean;
  ripple: string;
  info: (date: string) => DayInfo;
  onSelect: (date: string) => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>, date: string) => void;
  onHover: (date: string) => void;
  onFocusDate: (date: string) => void;
};

function Month({
  month,
  hiddenBelowLg,
  weeks,
  today,
  tabDate,
  checkIn,
  checkOut,
  rangeEnd,
  preview,
  tide,
  ripple,
  info,
  onSelect,
  onKeyDown,
  onHover,
  onFocusDate,
}: MonthProps) {
  const lead = weekdayIndex(month);
  const total = daysInMonth(month);
  const titleId = `cal-${month}`;
  const rows = Array.from({ length: weeks }, (_, week) =>
    Array.from({ length: 7 }, (_, col) => week * 7 + col - lead + 1),
  );

  return (
    <div className={hiddenBelowLg ? "max-lg:hidden" : undefined}>
      <h3
        id={titleId}
        className="font-display text-accent-800 flex h-11 items-center justify-center text-xl font-medium capitalize"
      >
        {formatMonth(month)}
      </h3>
      <table role="grid" aria-labelledby={titleId} className="w-full table-fixed border-spacing-0">
        <thead>
          <tr role="row">
            {copy.weekdays.map(([short, long]) => (
              <th
                key={long}
                role="columnheader"
                scope="col"
                abbr={long}
                className="text-ink-muted h-8 text-center text-[0.8125rem] font-medium sm:text-sm"
              >
                {short}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((week, row) => (
            <tr key={row} role="row">
              {week.map((day, col) => {
                if (day < 1 || day > total) {
                  return <td key={col} role="gridcell" aria-hidden="true" className="cal-cell" />;
                }
                const date = toISO(parseISO(month).y, parseISO(month).m, day);
                const detail = info(date);
                const isStart = date === checkIn;
                const isEnd = rangeEnd !== "" && date === rangeEnd;
                const hasRange = checkIn !== "" && rangeEnd !== "";
                const inside = hasRange && date > checkIn && date < rangeEnd;
                const band = !hasRange
                  ? undefined
                  : isStart
                    ? "start"
                    : isEnd
                      ? "end"
                      : inside
                        ? "mid"
                        : undefined;
                const edges = [
                  col === 0 || day === 1 ? "l" : "",
                  col === 6 || day === total ? "r" : "",
                ]
                  .join("")
                  .split("")
                  .join(" ");
                const selected = isStart || isEnd || inside;
                const chosen = isStart || (isEnd && !preview);
                const status = [
                  detail.status,
                  isStart ? copy.status.arrival : "",
                  isEnd && checkOut === date ? copy.status.departure : "",
                  inside ? copy.status.inStay : "",
                ]
                  .filter(Boolean)
                  .join(", ");

                return (
                  <td
                    key={col}
                    role="gridcell"
                    aria-selected={selected}
                    className="cal-cell"
                    data-band={band}
                    data-edge={band === "mid" ? edges : undefined}
                    data-preview={preview && band ? "" : undefined}
                    data-tide={tide && band ? "" : undefined}
                    style={
                      tide && band && checkIn
                        ? ({
                            "--i": Math.max(0, nightsBetween(checkIn, date)),
                          } as React.CSSProperties)
                        : undefined
                    }
                  >
                    <button
                      type="button"
                      data-date={date}
                      data-cal-tab={date === tabDate ? "true" : undefined}
                      data-state={detail.state === "open" ? undefined : detail.state}
                      data-edge={chosen ? "chosen" : isEnd ? "preview" : undefined}
                      data-today={date === today ? "" : undefined}
                      data-ripple={ripple === date ? "" : undefined}
                      tabIndex={date === tabDate ? 0 : -1}
                      aria-disabled={detail.disabled}
                      aria-label={`${formatLong(date)}, ${status}`}
                      className="cal-day"
                      onClick={() => onSelect(date)}
                      onKeyDown={(event) => onKeyDown(event, date)}
                      onMouseEnter={() => onHover(date)}
                      onFocus={() => onFocusDate(date)}
                    >
                      {day}
                      {isEnd && checkIn ? (
                        <span aria-hidden="true" className="cal-tip">
                          {reservationPage.nights(nightsBetween(checkIn, date))}
                        </span>
                      ) : null}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
