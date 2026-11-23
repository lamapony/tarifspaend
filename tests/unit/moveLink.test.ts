import { describe, expect, it } from "vitest";
import { DEFAULT_FROM, DEFAULT_MOVE, MAX_KWH, moveParams, moveWhat, presetInputs, readMoveParams, runHours, runMove, shareHash, startHour } from "@/lib/moveLink";
import { PRESETS } from "@/lib/constants";
import { moveSaving } from "@/lib/cost";

const read = (s: string) => readMoveParams(new URLSearchParams(s));

describe("moveParams (the calculator's part of the shared link)", () => {
  it("is empty for the first preset's own numbers, so an ordinary link stays #selskab=…", () => {
    expect(DEFAULT_MOVE).toEqual({ preset: "elbil", kwh: "18", perWeek: "3" });
    expect(moveParams(DEFAULT_MOVE)).toBe("");
    expect(moveWhat(DEFAULT_MOVE)).toBeNull();
  });

  it("names the preset and only the numbers that differ from it", () => {
    expect(moveParams({ preset: "elbil", kwh: "40", perWeek: "5" })).toBe("&flyt=elbil&kwh=40&gange=5");
    expect(moveParams({ preset: "elbil", kwh: "40", perWeek: "3" })).toBe("&flyt=elbil&kwh=40");
    expect(moveParams(presetInputs("varmepumpe"))).toBe("&flyt=varmepumpe");
    expect(moveParams({ ...presetInputs("opvask"), perWeek: "7" })).toBe("&flyt=opvask&gange=7");
  });

  it("writes decimals with a full stop and accepts the typed comma", () => {
    expect(moveParams({ preset: "elbil", kwh: "22,5", perWeek: "3,5" })).toBe("&flyt=elbil&kwh=22.5&gange=3.5");
  });

  it("hands over nothing while a field is invalid", () => {
    expect(moveParams({ preset: "elbil", kwh: "", perWeek: "5" })).toBe("");
    expect(moveParams({ preset: "elbil", kwh: String(MAX_KWH + 1), perWeek: "3" })).toBe("");
    expect(moveParams({ preset: "elbil", kwh: "40", perWeek: "8" })).toBe("");
  });

  it("ignores the kWh box of a fixed preset", () => {
    expect(moveParams({ preset: "opvask", kwh: "99", perWeek: "5" })).toBe("&flyt=opvask");
  });
});

describe("readMoveParams (opening a shared link)", () => {
  it("round-trips what moveParams wrote, in the input boxes' own format", () => {
    for (const m of [
      { preset: "elbil", kwh: "40", perWeek: "5" },
      { preset: "elbil", kwh: "22,5", perWeek: "3,5" },
      { preset: "vask-tor", kwh: "2,16", perWeek: "6" },
      presetInputs("varmepumpe"),
    ])
      expect(read(moveParams(m).slice(1))).toEqual(m);
  });

  it("reads 1.125 in a link as 1,125 kWh, not as a thousands group", () => {
    expect(read("flyt=elbil&kwh=1.125")?.kwh).toBe("1,125");
  });

  it("names no calculation without a known preset", () => {
    expect(read("selskab=dinel")).toBeNull();
    expect(read("flyt=sauna&kwh=40")).toBeNull();
  });

  it("puts the preset's own number in a field the calculator would reject", () => {
    expect(read("flyt=elbil&kwh=9999&gange=14")).toEqual({ preset: "elbil", kwh: "18", perWeek: "3" });
    expect(read("flyt=elbil&kwh=-4&gange=1e2")).toEqual({ preset: "elbil", kwh: "18", perWeek: "3" });
    expect(read(`flyt=elbil&kwh=${MAX_KWH}`)?.kwh).toBe(String(MAX_KWH));
    // A fixed preset's kWh cannot be typed, so a link cannot change it either.
    expect(read("flyt=opvask&kwh=40&gange=7")).toEqual({ preset: "opvask", kwh: "0,9", perWeek: "7" });
  });
});

describe("moveWhat (the share row's caption)", () => {
  it("says what the friend will see", () => {
    expect(moveWhat({ preset: "elbil", kwh: "40", perWeek: "5" })).toBe("din beregning (Elbil, 40 kWh, 5 gange om ugen)");
    expect(moveWhat({ preset: "elbil", kwh: "22,5", perWeek: "1" })).toBe("din beregning (Elbil, 22,5 kWh, 1 gang om ugen)");
    expect(moveWhat(presetInputs("varmepumpe"))).toBe("din beregning (Varmepumpe, 7 gange om ugen)");
  });
});

describe("the start hour (fra)", () => {
  it("stays out of the link at kl. 18 and goes in for any other hour", () => {
    expect(moveParams({ ...DEFAULT_MOVE, from: 18 })).toBe("");
    expect(moveParams({ ...DEFAULT_MOVE, from: 21 })).toBe("&flyt=elbil&fra=21");
    expect(moveParams({ ...DEFAULT_MOVE, from: 0 })).toBe("&flyt=elbil&fra=0");
    expect(moveParams({ preset: "elbil", kwh: "40", perWeek: "5", from: 17 })).toBe("&flyt=elbil&kwh=40&gange=5&fra=17");
    expect(moveParams({ ...presetInputs("opvask"), from: 20 })).toBe("&flyt=opvask&fra=20");
  });

  it("round-trips, and a link without fra is kl. 18", () => {
    for (const m of [
      { ...DEFAULT_MOVE, from: 21 },
      { preset: "elbil", kwh: "40", perWeek: "5", from: 0 },
      { ...presetInputs("vask-tor"), from: 23 },
    ])
      expect(read(moveParams(m).slice(1))).toEqual(m);
    expect(startHour(read("flyt=elbil")!)).toBe(DEFAULT_FROM);
  });

  it("reads only a whole hour of the day, else kl. 18", () => {
    for (const bad of ["24", "-1", "21.5", "9pm", "", "021", "1e1"]) expect(startHour(read(`flyt=elbil&fra=${bad}`)!)).toBe(18);
    expect(read("flyt=elbil&fra=07")?.from).toBe(7);
    expect(startHour({ from: 3.5 })).toBe(18);
  });

  it("is named in the share row's caption when it is not kl. 18", () => {
    expect(moveWhat({ ...DEFAULT_MOVE, from: 21 })).toBe("din beregning (Elbil, 18 kWh, 3 gange om ugen, start kl. 21)");
    expect(moveWhat({ ...presetInputs("varmepumpe"), from: 18 })).toBe("din beregning (Varmepumpe, 7 gange om ugen)");
  });
});

describe("shareHash (the link Del linket hands over)", () => {
  const calc = { preset: "elbil", kwh: "40", perWeek: "5" };
  it("names a chosen company, then a chosen season, then the calculation", () => {
    expect(shareHash("dinel", null, DEFAULT_MOVE)).toBe("#selskab=dinel");
    expect(shareHash("dinel", "sommer", DEFAULT_MOVE)).toBe("#selskab=dinel&saeson=sommer");
    expect(shareHash("dinel", null, calc)).toBe("#selskab=dinel&flyt=elbil&kwh=40&gange=5");
  });

  it("names no company for the preset: the plain home page, or only what the visitor chose", () => {
    expect(shareHash(null, null, DEFAULT_MOVE)).toBe("");
    expect(shareHash(null, "sommer", DEFAULT_MOVE)).toBe("#saeson=sommer");
    expect(shareHash(null, null, calc)).toBe("#flyt=elbil&kwh=40&gange=5");
    // What the friend's page reads back from it: the same calculation.
    expect(read(shareHash(null, null, calc).slice(1))).toEqual(read("flyt=elbil&kwh=40&gange=5"));
  });

  it("never hands over an invalid field", () => {
    expect(shareHash(null, null, { ...calc, perWeek: "8" })).toBe("");
  });
});

describe("runMove (the per-run saving the calculator and the answer's line share)", () => {
  // Cheap 00–06, dear 17–21, middling otherwise.
  const totals = Array.from({ length: 24 }, (_, h) => (h < 6 ? 1 : h >= 17 && h < 21 ? 4 : 2));
  const elbil = PRESETS.find((p) => p.id === "elbil")!;

  it("is the preset's charge moved from kl. 18 to the cheapest start, as moveSaving computes it", () => {
    const r = runMove(totals, DEFAULT_MOVE)!;
    expect(r.preset.id).toBe("elbil");
    expect(r.kwh).toBe(18);
    expect(r.from).toBe(DEFAULT_FROM);
    expect(r.hours).toBe(elbil.hours);
    expect(r.move).toEqual(moveSaving(totals, 18, elbil.hours, DEFAULT_FROM));
    expect(r.move.to).toBe(0);
    expect(r.move.saving).toBeCloseTo(18 * 4 - 18 * 1);
  });

  it("follows a typed charge (more hours on the same charger) and a typed start hour", () => {
    const r = runMove(totals, { preset: "elbil", kwh: "40", perWeek: "3", from: 21 })!;
    expect(r.hours).toBe(runHours(elbil, 40));
    expect(r.hours).toBeGreaterThan(elbil.hours);
    expect(r.from).toBe(21);
    expect(r.move).toEqual(moveSaving(totals, 40, r.hours, 21));
  });

  it("is null for a rejected field, so no figure is shown that the calculator does not show", () => {
    expect(runMove(totals, { preset: "elbil", kwh: "0", perWeek: "3" })).toBeNull();
    expect(runMove(totals, { preset: "elbil", kwh: String(MAX_KWH + 1), perWeek: "3" })).toBeNull();
  });

  it("keeps a fixed preset's own kWh and hours whatever the box held", () => {
    const dish = PRESETS.find((p) => p.id === "opvask")!;
    const r = runMove(totals, { preset: "opvask", kwh: "99", perWeek: "5" })!;
    expect(r.kwh).toBe(dish.kwh);
    expect(r.hours).toBe(dish.hours);
  });
});
