import { describe, expect, it, vi } from "vitest";
import { chartAxisRange, formatChartNumber, renderCartesianChart } from "../src/shared/presentationCharts";

const xml = (source: string) => new DOMParser().parseFromString(source, "application/xml");
const axis = (body: string) => xml(`<valAx>${body}</valAx>`).documentElement;
const numberCache = (values: (number | null)[]) => `<numLit><ptCount val="${values.length}"/>${values.map((v, i) => v == null ? "" : `<pt idx="${i}"><v>${v}</v></pt>`).join("")}</numLit>`;
const textStyle = '<txPr><p><pPr><defRPr sz="1600"><latin typeface="Times New Roman"/><ea typeface="SimSun"/></defRPr></pPr></p></txPr>';
function chart(options: { labels?: string; legend?: string; values?: (number | null)[]; blank?: string; kind?: string } = {}) {
  const kind = options.kind ?? "lineChart";
  return xml(`<chartSpace><chart><plotArea><layout><manualLayout><layoutTarget val="inner"/><xMode val="edge"/><yMode val="edge"/>
    <x val="0.2"/><y val="0.1"/><w val="0.7"/><h val="0.7"/></manualLayout></layout><${kind}><grouping val="standard"/>
    <ser><idx val="0"/><tx><v>Survey</v></tx><marker><symbol val="none"/></marker>${options.labels ?? `<dLbls>${textStyle}<showVal val="1"/><numFmt formatCode="0.00"/><dLblPos val="t"/></dLbls>`}
    <cat><strLit><ptCount val="3"/><pt idx="0"><v>Alpha</v></pt><pt idx="1"><v>Beta</v></pt><pt idx="2"><v>Gamma</v></pt></strLit></cat>
    <val>${numberCache(options.values ?? [34.125, 19.75, 42.5])}</val></ser><axId val="1"/><axId val="2"/></${kind}>
    <catAx><axId val="1"/><axPos val="b"/></catAx><valAx><axId val="2"/><scaling><min val="0"/><max val="90"/></scaling><axPos val="l"/>
    <majorUnit val="22.5"/><crossBetween val="between"/><numFmt formatCode="General"/><majorGridlines/></valAx></plotArea>${options.legend ?? ""}
    <dispBlanksAs val="${options.blank ?? "gap"}"/></chart></chartSpace>`);
}
function paint(doc: Document) {
  const text: { text: string; x: number; y: number; font: string }[] = [];
  const ctx = { font: "", save: vi.fn(), restore: vi.fn(), beginPath: vi.fn(), closePath: vi.fn(), scale: vi.fn(),
    getTransform: () => ({ a: 1, b: 0, c: 0, d: 1 }),
    moveTo: vi.fn(), lineTo: vi.fn(), rect: vi.fn(), arc: vi.fn(), clip: vi.fn(), stroke: vi.fn(), fill: vi.fn(),
    fillRect: vi.fn(), strokeRect: vi.fn(), setLineDash: vi.fn(), measureText: (s: string) => ({ width: s.length * 6 }),
    fillText(textValue: string, x: number, y: number) { text.push({ text: textValue, x, y, font: this.font }); }
  };
  const result = renderCartesianChart(ctx as unknown as CanvasRenderingContext2D, doc, { x: 0, y: 0, width: 1000, height: 600 }, 1 / 12700,
    { color: () => undefined, theme: {}, font: p => ({ szPx: Number(p?.getAttribute("sz") ?? 1200) / 100,
      fontStr: `${p?.getAttribute("sz") ?? 1200} ${p?.querySelector("latin")?.getAttribute("typeface") ?? "default"}` }) });
  return { ctx, text, result };
}

describe("native chart settings", () => {
  it("uses explicit noninteger major units and bounds rather than recomputing them from data", () => {
    expect(chartAxisRange(axis('<scaling><min val="0"/><max val="70"/></scaling><majorUnit val="17.5"/>'), [41.39, 54.73]))
      .toMatchObject({ min: 0, max: 70, step: 17.5, ticks: [0, 17.5, 35, 52.5, 70] });
    expect(chartAxisRange(axis('<scaling><min val="-0.5"/><max val="0.5"/><orientation val="maxMin"/></scaling><majorUnit val="0.25"/>'), [0.2]))
      .toMatchObject({ ticks: [-0.5, -0.25, 0, 0.25, 0.5], reversed: true });
  });
  it("bounds automatic and invalid-axis calculations", () => {
    expect(chartAxisRange(axis(""), [13200, 26000])).toMatchObject({ min: 0, max: 30000, step: 10000 });
    expect(chartAxisRange(axis('<scaling><min val="10"/><max val="-10"/></scaling>'), [0])).toBeNull();
    expect(chartAxisRange(axis('<majorUnit val="0.00000000001"/>'), [200])!.ticks.length).toBeLessThan(1001);
  });
  it.each([[17.5, "General", "17.5"], [15000, "General", "15000"], [34.125, "0.00", "34.13"],
    [.12345, "0.0%", "12.3%"], [1234, "#,##0", "1,234"], [-12.5, '0.00;(0.00)', '(12.50)']])("formats %s with %s", (value, format, expected) => {
    expect(formatChartNumber(Number(value), String(format))).toBe(expected);
  });
  it("keeps the source plot rectangle, labels, fonts, axis range and absent legend", () => {
    const { text, result } = paint(chart());
    expect(result).toBe(true);
    expect(text.map(t => t.text)).toEqual(expect.arrayContaining(["90", "67.5", "45", "22.5", "0", "Alpha", "34.13", "19.75", "42.50"]));
    expect(text.some(t => t.text === "Survey")).toBe(false);
    const label = text.find(t => t.text === "34.13")!;
    expect(label.font).toBe("1600 Times New Roman");
    expect(label.x).toBeCloseTo(200 + 700 / 6);
    expect(label.y).toBeCloseTo(60 + 420 * (1 - 34.125 / 90) - 16 * .35);
  });
  it("honors disabled and overridden per-point labels, and explicit legends", () => {
    const { text } = paint(chart({ legend: '<legend><legendPos val="b"/></legend>', labels: `<dLbls><dLbl><idx val="0"/><delete val="1"/></dLbl>
      <dLbl><idx val="1"/><showVal val="1"/><numFmt formatCode="0.0"/></dLbl><showVal val="0"/></dLbls>` }));
    expect(text.map(t => t.text)).toContain("19.8");
    expect(text.some(t => ["34.13", "42.50"].includes(t.text))).toBe(false);
    expect(text.filter(t => t.text === "Survey")).toHaveLength(1);
  });
  it("does not convert a missing cached point into zero or a continuous line", () => {
    const gap = paint(chart({ values: [34, null, 42] }));
    const span = paint(chart({ values: [34, null, 42], blank: "span" }));
    expect(gap.text.filter(t => t.text === "0.00")).toHaveLength(0);
    expect(span.ctx.lineTo.mock.calls.length).toBe(gap.ctx.lineTo.mock.calls.length + 1);
  });
  it("leaves other chart families to the fallback without drawing a misleading partial chart", () => {
    const result = paint(chart({ kind: "pieChart" }));
    expect(result.result).toBe(false);
    expect(result.ctx.save).not.toHaveBeenCalled();
    expect(result.text).toHaveLength(0);
  });
});
