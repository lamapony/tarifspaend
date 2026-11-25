import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { leaderboard } from "@/lib/cost";
import { data } from "@/lib/data";
import { datedScript } from "@/lib/dated";
import { inRange, noticeRanges, noticeState, type NoticeProps } from "@/lib/notice";
import { periodId } from "@/lib/format";
import { addDays, currentRow } from "@/lib/tariff-core.mjs";

const asOf = data.asOf;

// The props the two static pages pass (src/app/netselskaber/page.tsx, src/app/netselskab/[slug]/page.tsx).
const lbProps: NoticeProps = {
  ended: leaderboard(data.companies, asOf)
    .filter((x) => x.row)
    .map((x) => ({
      name: x.company.name,
      slug: x.company.slug,
      validTo: x.row!.validTo,
      nextFrom: (x.row!.validTo && x.company.rows.find((r) => r.validFrom >= x.row!.validTo!)?.validFrom) || null,
    })),
};
const companyProps: NoticeProps[] = data.companies.flatMap((c) => {
  const cur = currentRow(c.rows, asOf);
  if (!cur) return [{}];
  const later = c.rows.filter((r) => r.validFrom > asOf).map((r) => ({ validFrom: r.validFrom, validTo: r.validTo, id: periodId(r) }));
  return [{ validTo: cur.validTo, later }];
});

describe("noticeRanges: one printed notice per date range covers every date", () => {
  it("on every day of the next 400, the printed range for that day says what the notice says that day", () => {
    for (const p of [lbProps, ...companyProps]) {
      const ranges = noticeRanges(asOf, p);
      for (let i = 0; i <= 400; i++) {
        const day = addDays(asOf, i);
        const hits = ranges.filter((r) => inRange(day, r.from, r.to));
        const state = noticeState(day, asOf, p);
        expect(hits.length).toBe(state ? 1 : 0);
        if (state) expect(hits[0].state).toEqual(state);
      }
    }
  });

  it("prints nothing for the snapshot date, and the ranges do not overlap", () => {
    for (const p of [lbProps, ...companyProps]) {
      const ranges = noticeRanges(asOf, p);
      expect(ranges.every((r) => r.from > asOf)).toBe(true);
      ranges.forEach((r, i) => i > 0 && expect(ranges[i - 1].to! <= r.from).toBe(true));
    }
  });

  it("joins neighbouring days that say the same, so the HTML holds a few notices, not one per day", () => {
    const p: NoticeProps = { ended: [{ name: "A", slug: "a", validTo: "2026-12-01", nextFrom: "2026-12-01" }] };
    expect(noticeRanges("2026-11-18", p).map((r) => [r.from, r.to, r.state.kind])).toEqual([
      ["2026-11-29", "2026-12-01", "data-age"],
      ["2026-12-01", null, "rows-ended"],
    ]);
  });
});

describe("datedScript: shows the range holding the visitor's Danish date before the first paint", () => {
  type El = { hidden: boolean; textContent: string; attrs: Record<string, string>; getAttribute: (k: string) => string | null };
  const el = (attrs: Record<string, string>): El => ({ hidden: true, textContent: "", attrs, getAttribute: (k) => attrs[k] ?? null });
  const run = (now: string, els: El[], days: El[]) => {
    const document = { querySelectorAll: (sel: string) => (sel === "[data-dated-days]" ? days : els) };
    class FixedDate extends Date {
      constructor() {
        super(now);
      }
    }
    runInNewContext(datedScript("2026-11-18"), { document, Date: FixedDate, Intl, String, Math });
  };

  it("picks the range by the Danish day, also just after midnight in Copenhagen", () => {
    const a = el({ "data-dated-from": "2026-11-21", "data-dated-to": "2026-11-29" });
    const b = el({ "data-dated-from": "2026-11-29" });
    const days = el({});
    run("2026-11-28T23:30:00Z", [a, b], [days]); // 00:30 on 29 November in Copenhagen
    expect([a.hidden, b.hidden]).toEqual([true, false]);
    expect(days.textContent).toBe("11");
    run("2026-11-24T10:00:00Z", [a, b], [days]);
    expect([a.hidden, b.hidden]).toEqual([false, true]);
  });

  it("shows nothing for a clock before the snapshot", () => {
    const a = el({ "data-dated-from": "2026-11-19" });
    run("2026-11-01T10:00:00Z", [a], []);
    expect(a.hidden).toBe(true);
  });

  it("refuses an asOf that is not a date, so nothing else can reach the inline script", () => {
    expect(() => datedScript('2026-11-18";alert(1)//')).toThrow();
  });
});
