import { directChild } from "./presentationLayout";

type Node = Element | null | undefined;
const child = (node: Node, name: string) => directChild(node ?? null, name);
const children = (node: Node, name: string) => Array.from(node?.children ?? []).filter(el => el.localName === name);
const val = (node: Node, name: string, fallback = "") => child(node, name)?.getAttribute("val") ?? fallback;
function numeric(node: Node, name: string): number | undefined {
  const raw = child(node, name)?.getAttribute("val");
  return raw != null && raw.trim() && Number.isFinite(Number(raw)) ? Number(raw) : undefined;
}
const flag = (node: Node, name: string) => child(node, name) ? !["0", "false"].includes(val(node, name, "1")) : undefined;
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

interface Rect { x: number; y: number; width: number; height: number }
interface Font { fontStr: string; szPx: number }
interface Services {
  color(element: Element | null | undefined): string | undefined;
  font(properties: Element | null): Font;
  theme: Record<string, string>;
}

function cache(node: Node): { values: string[]; format: string } {
  const source = child(child(node, "numRef"), "numCache") ?? child(child(node, "strRef"), "strCache")
    ?? child(node, "numLit") ?? child(node, "strLit");
  const count = clamp(numeric(source, "ptCount") ?? 0, 0, 10000);
  const values: string[] = Array.from({ length: count }, () => "");
  for (const point of children(source, "pt")) {
    const index = Number(point.getAttribute("idx"));
    if (Number.isInteger(index) && index >= 0 && index < 10000) values[index] = child(point, "v")?.textContent ?? "";
  }
  return { values, format: child(source, "formatCode")?.textContent ?? "General" };
}

// Ordinary numeric, grouped and percentage formats. General preserves meaningful
// decimals; it must not abbreviate 15000 to 15K or round 17.5 to an integer.
export function formatChartNumber(value: number, format = "General") {
  const sections = format.split(";");
  const section = sections[value < 0 && sections.length > 1 ? 1 : value === 0 && sections.length > 2 ? 2 : 0];
  const clean = section.replace(/\[[^\]]*\]/g, "").replace(/"([^"]*)"/g, "$1").replace(/\\(.)/g, "$1");
  if (!clean || /^general$/i.test(clean) || !/[0#?]/.test(clean)) return String(Number(value.toPrecision(12)));
  const pattern = clean.match(/[0#?,]+(?:\.[0#?]+)?/);
  if (!pattern) return String(value);
  const decimals = pattern[0].split(".")[1] ?? "";
  const minimum = decimals.replace(/[^0]/g, "").length, maximum = Math.min(decimals.length, 12);
  const number = new Intl.NumberFormat("en-US", { useGrouping: pattern[0].includes(","),
    minimumFractionDigits: Math.min(minimum, maximum), maximumFractionDigits: maximum })
    .format((sections.length > 1 && value < 0 ? -value : value) * (clean.includes("%") ? 100 : 1));
  return clean.replace(pattern[0], number);
}

export function chartAxisRange(axis: Node, values: number[]) {
  const scaling = child(axis, "scaling");
  const explicitMin = numeric(scaling, "min"), explicitMax = numeric(scaling, "max");
  let dataMin = 0, dataMax = 0;
  for (const value of values) if (Number.isFinite(value)) { dataMin = Math.min(dataMin, value); dataMax = Math.max(dataMax, value); }
  let min = explicitMin ?? dataMin, max = explicitMax ?? dataMax;
  if (!(max > min)) { min = explicitMin ?? min - 1; max = explicitMax ?? min + 2; }
  if (!(max > min)) return null;
  const rough = (max - min) / 5, magnitude = 10 ** Math.floor(Math.log10(rough));
  const automaticStep = [1, 2, 5, 10].find(n => n * magnitude >= rough)! * magnitude;
  const requestedStep = numeric(axis, "majorUnit");
  const step = requestedStep && requestedStep > 0 && (max - min) / requestedStep <= 1000 ? requestedStep : automaticStep;
  if (explicitMin == null) min = Math.floor(min / step) * step;
  if (explicitMax == null) max = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: Math.min(1001, Math.floor((max - min) / step + 1e-8) + 1) }, (_, i) => Number((min + i * step).toPrecision(12)));
  return { min, max, step, ticks, reversed: val(scaling, "orientation") === "maxMin" };
}

function textProperties(node: Node) {
  const body = child(node, "txPr") ?? child(child(node, "tx"), "rich");
  const para = child(body, "p");
  return child(child(para, "pPr"), "defRPr") ?? child(child(para, "r"), "rPr");
}

function mergedText(sources: Node[]) {
  const properties = sources.map(textProperties).filter((p): p is Element => !!p);
  if (!properties.length) return null;
  const merged = properties[0].cloneNode(true) as Element;
  for (const source of properties.slice(1)) {
    for (const attr of source.attributes) if (!merged.hasAttribute(attr.name)) merged.setAttribute(attr.name, attr.value);
    for (const el of source.children) if (!child(merged, el.localName)) merged.appendChild(el.cloneNode(true));
  }
  return merged;
}

function chartText(node: Node): string {
  const body = child(node, "rich");
  if (body) return children(body, "p").map(p => Array.from(p.getElementsByTagNameNS("*", "t"), el => el.textContent).join("")).join("\n");
  return child(node, "v")?.textContent ?? cache(node).values.join("");
}

// Handles ordinary two-dimensional line and clustered bar/column charts. Other
// chart families continue through the existing renderer, without inventing a
// partial interpretation of combination, logarithmic or stacked charts.
export function renderCartesianChart(ctx: CanvasRenderingContext2D, doc: Document, frame: Rect, scale: number, services: Services): boolean {
  const root = doc.documentElement, chart = child(root, "chart"), plot = child(chart, "plotArea");
  const plots = Array.from(plot?.children ?? []).filter(el => el.localName.endsWith("Chart"));
  if (plots.length !== 1 || !["lineChart", "barChart"].includes(plots[0].localName)) return false;
  const type = plots[0], line = type.localName === "lineChart", horizontal = !line && val(type, "barDir", "col") === "bar";
  if (!["standard", "clustered"].includes(val(type, "grouping", line ? "standard" : "clustered"))) return false;
  const ids = children(type, "axId").map(el => el.getAttribute("val"));
  const axes = Array.from(plot?.children ?? []).filter(el => ids.includes(val(el, "axId")));
  const category = axes.find(el => el.localName === "catAx"), valueAxis = axes.find(el => el.localName === "valAx");
  if (!category || !valueAxis || axes.filter(el => el.localName.endsWith("Ax")).length !== 2 || child(child(valueAxis, "scaling"), "logBase")) return false;
  const elements = children(type, "ser");
  if (!elements.length || elements.length > 100 || flag(type, "smooth") || elements.some(el => flag(el, "smooth") || child(el, "trendline") || child(el, "errBars"))) return false;
  const series = elements.map((el, i) => {
    const data = cache(child(el, "val"));
    return { el, name: chartText(child(el, "tx")), categories: cache(child(el, "cat")).values,
      values: data.values.map(v => v?.trim() && Number.isFinite(Number(v)) ? Number(v) : null), format: data.format,
      color: services.color(child(child(el, "spPr"), line ? "ln" : "solidFill")) ?? "#" + (services.theme["accent" + (i % 6 + 1)] ?? "4472C4") };
  });
  const count = Math.max(...series.map(s => Math.max(s.categories.length, s.values.length)));
  const range = chartAxisRange(valueAxis, series.flatMap(s => s.values.filter((v): v is number => v != null)));
  if (!count || count > 10000 || !range) return false;
  const pt = 12700 * scale;
  const setText = (...sources: Node[]) => {
    const properties = mergedText([...sources, root]), font = services.font(properties);
    ctx.font = font.fontStr; ctx.fillStyle = services.color(child(properties, "solidFill")) ?? "#000000";
    return font.szPx;
  };
  const stroke = (element: Node, fallback: string, defaultWidth = .75) => {
    if (child(element, "noFill")) return false;
    ctx.strokeStyle = services.color(element) ?? fallback;
    const width = element?.getAttribute("w");
    ctx.lineWidth = width != null && Number.isFinite(Number(width)) ? Number(width) * scale : defaultWidth * pt;
    const dash = val(element, "prstDash", "solid");
    ctx.setLineDash(dash === "solid" ? [] : dash.toLowerCase().includes("dot") ? [pt, 2 * pt] : [4 * pt, 3 * pt]);
    return true;
  };
  const segment = (x: number, y: number, xx: number, yy: number, props: Node, fallback: string) => {
    if (!stroke(props, fallback)) return;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(xx, yy); ctx.stroke();
  };
  const background = (props: Node, rect: Rect) => {
    const fill = child(props, "solidFill"), outline = child(props, "ln");
    const color = services.color(fill);
    if (color) { ctx.fillStyle = color; ctx.fillRect(rect.x, rect.y, rect.width, rect.height); }
    if (outline && stroke(outline, "#000")) ctx.strokeRect(rect.x, rect.y, rect.width, rect.height);
  };

  ctx.save();
  try {
    // A grouped chart's frame changes size, but its explicit point sizes do
    // not double with the group's child-coordinate ratio. Normalize the two
    // canvas bases while retaining position, rotation and reflection.
    const matrix = ctx.getTransform();
    const stretchX = Math.hypot(matrix.a, matrix.b), stretchY = Math.hypot(matrix.c, matrix.d);
    if (stretchX > 0 && stretchY > 0) {
      ctx.scale(1 / stretchX, 1 / stretchY);
      frame = { x: frame.x * stretchX, y: frame.y * stretchY, width: frame.width * stretchX, height: frame.height * stretchY };
    }
    background(child(root, "spPr"), frame);
    const legend = child(chart, "legend"), legendPosition = val(legend, "legendPos", "r");
    const title = flag(chart, "autoTitleDeleted") ? undefined : child(chart, "title");
    const titleText = chartText(child(title, "tx"));
    const titleHeight = titleText ? setText(title) * 1.6 : 0;
    const legendSize = legend ? setText(legend) : 0;
    const visibleSeries = series.filter(s => !children(legend, "legendEntry").some(entry => val(entry, "idx") === val(s.el, "idx") && flag(entry, "delete")));
    const legendWidth = legend ? Math.max(0, ...visibleSeries.map(s => ctx.measureText(s.name).width)) + legendSize * 2 : 0;
    const valueSize = setText(valueAxis), valueFormat = child(valueAxis, "numFmt")?.getAttribute("formatCode") ?? "General";
    const tickWidth = Math.max(...range.ticks.map(v => ctx.measureText(formatChartNumber(v, valueFormat)).width));
    const categorySize = setText(category);
    const plotRect = { x: frame.x + Math.max(frame.width * .12, horizontal ? frame.width * .2 : tickWidth + 6 * pt),
      y: frame.y + Math.max(frame.height * .06, valueSize * .6) + titleHeight,
      width: 0, height: 0 };
    let right = frame.x + frame.width - frame.width * .04;
    let bottom = frame.y + frame.height - Math.max(frame.height * .12, categorySize * 1.8);
    if (legend && !flag(legend, "overlay")) {
      if (["r", "tr"].includes(legendPosition)) right -= legendWidth;
      else if (legendPosition === "l") plotRect.x += legendWidth;
      else if (legendPosition === "t") plotRect.y += legendSize * 1.8;
      else bottom -= legendSize * 1.8;
    }
    plotRect.width = Math.max(pt, right - plotRect.x); plotRect.height = Math.max(pt, bottom - plotRect.y);
    const manual = child(child(plot, "layout"), "manualLayout");
    const coordinates = ["x", "y", "w", "h"].map(name => numeric(manual, name));
    if (val(manual, "layoutTarget", "outer") === "inner" && ["xMode", "yMode"].every(name => val(manual, name) === "edge")
      && coordinates.every((v): v is number => v != null && v >= 0 && v <= 1) && coordinates[2]! > 0 && coordinates[3]! > 0) {
      [plotRect.x, plotRect.y, plotRect.width, plotRect.height] = [frame.x + coordinates[0]! * frame.width,
        frame.y + coordinates[1]! * frame.height, coordinates[2]! * frame.width, coordinates[3]! * frame.height];
    }
    background(child(plot, "spPr"), plotRect);
    const p = plotRect;
    const valueCoordinate = (value: number) => {
      const fraction = (value - range.min) / (range.max - range.min), t = range.reversed ? 1 - fraction : fraction;
      return horizontal ? p.x + t * p.width : p.y + (1 - t) * p.height;
    };
    const between = !line || val(valueAxis, "crossBetween", "between") === "between";
    const reversedCategories = val(child(category, "scaling"), "orientation") === "maxMin";
    const categoryCoordinate = (i: number) => {
      let fraction = count === 1 ? .5 : between ? (i + .5) / count : i / (count - 1);
      if (reversedCategories) fraction = 1 - fraction;
      return horizontal ? p.y + (1 - fraction) * p.height : p.x + fraction * p.width;
    };
    const axisLine = (axis: Node) => child(child(axis, "spPr"), "ln");
    const catAt = numeric(category, "crossesAt") ?? (val(category, "crosses") === "max" ? range.max : clamp(0, range.min, range.max));
    const baseline = valueCoordinate(catAt);
    const valueAtFarEdge = ["r", "t"].includes(val(valueAxis, "axPos", horizontal ? "b" : "l"));
    const categoryAtFarEdge = ["r", "t"].includes(val(category, "axPos", horizontal ? "l" : "b"));
    const valueEdge = horizontal ? (valueAtFarEdge ? p.y : p.y + p.height) : (valueAtFarEdge ? p.x + p.width : p.x);
    const categoryEdge = horizontal ? (categoryAtFarEdge ? p.x + p.width : p.x) : (categoryAtFarEdge ? p.y : p.y + p.height);
    if (!flag(valueAxis, "delete")) {
      const grid = child(valueAxis, "majorGridlines");
      for (const tick of range.ticks) {
        const pos = valueCoordinate(tick);
        if (grid) horizontal ? segment(pos, p.y, pos, p.y + p.height, axisLine(grid), "#ddd")
          : segment(p.x, pos, p.x + p.width, pos, axisLine(grid), "#ddd");
        if (val(valueAxis, "tickLblPos") !== "none") {
          setText(valueAxis); ctx.textAlign = horizontal ? "center" : valueAtFarEdge ? "left" : "right";
          ctx.textBaseline = horizontal ? (valueAtFarEdge ? "bottom" : "top") : "middle";
          ctx.fillText(formatChartNumber(tick, valueFormat), horizontal ? pos : valueEdge + (valueAtFarEdge ? 4 : -4) * pt,
            horizontal ? valueEdge + (valueAtFarEdge ? -4 : 4) * pt : pos);
        }
      }
      horizontal ? segment(p.x, valueEdge, p.x + p.width, valueEdge, axisLine(valueAxis), "#ddd")
        : segment(valueEdge, p.y, valueEdge, p.y + p.height, axisLine(valueAxis), "#ddd");
    }
    if (!flag(category, "delete")) {
      const grid = child(category, "majorGridlines");
      const skip = Math.max(1, numeric(category, "tickLblSkip") ?? 1);
      for (let i = 0; i < count; i += skip) {
        const pos = categoryCoordinate(i);
        if (grid) horizontal ? segment(p.x, pos, p.x + p.width, pos, axisLine(grid), "#ddd")
          : segment(pos, p.y, pos, p.y + p.height, axisLine(grid), "#ddd");
        if (val(category, "tickLblPos") !== "none") {
          setText(category); ctx.textAlign = horizontal ? (categoryAtFarEdge ? "left" : "right") : "center";
          ctx.textBaseline = horizontal ? "middle" : categoryAtFarEdge ? "bottom" : "top";
          ctx.fillText(series[0].categories[i] ?? String(i + 1), horizontal ? categoryEdge + (categoryAtFarEdge ? 5 : -5) * pt : pos,
            horizontal ? pos : categoryEdge + (categoryAtFarEdge ? -8 : 8) * pt);
        }
      }
      horizontal ? segment(baseline, p.y, baseline, p.y + p.height, axisLine(category), "#ddd")
        : segment(p.x, baseline, p.x + p.width, baseline, axisLine(category), "#ddd");
    }

    const pendingLabels: { s: typeof series[number]; i: number; value: number; x: number; y: number; base: number }[] = [];
    const slot = (horizontal ? p.height : p.width) / count;
    const gap = clamp(numeric(type, "gapWidth") ?? 150, 0, 500) / 100;
    const overlap = clamp(numeric(type, "overlap") ?? 0, -100, 100) / 100;
    const barSize = slot / (gap + series.length - overlap * (series.length - 1));
    const groupSize = barSize * (series.length - overlap * (series.length - 1));
    ctx.save();
    ctx.beginPath(); ctx.rect(p.x, p.y, p.width, p.height); ctx.clip();
    try {
      series.forEach((s, seriesIndex) => {
        const points = s.values.map((value, i) => {
          if (value == null) {
            if (val(chart, "dispBlanksAs", "gap") !== "zero") return null;
            value = 0;
          }
          const cat = categoryCoordinate(i), position = valueCoordinate(value);
          return { x: horizontal ? position : cat, y: horizontal ? cat : position, value, i };
        });
        if (line) {
          const outline = child(child(s.el, "spPr"), "ln");
          if (stroke(outline, s.color, 1.5)) {
            ctx.beginPath(); let connected = false;
            for (const point of points) {
              if (!point) { if (val(chart, "dispBlanksAs") !== "span") connected = false; continue; }
              if (connected) ctx.lineTo(point.x, point.y); else ctx.moveTo(point.x, point.y);
              connected = true;
            }
            ctx.stroke();
          }
        }
        for (const point of points) {
          if (!point) continue;
          const override = children(s.el, "dPt").find(el => numeric(el, "idx") === point.i);
          const props = child(override, "spPr") ?? child(s.el, "spPr");
          if (line) {
            const marker = child(override, "marker") ?? child(s.el, "marker");
            const symbol = val(marker, "symbol", flag(type, "marker") ? "circle" : "none");
            const radius = clamp(numeric(marker, "size") ?? 5, 2, 72) * pt / 2;
            if (symbol !== "none") {
              const markerProps = child(marker, "spPr");
              ctx.beginPath();
              if (symbol === "square") ctx.rect(point.x - radius, point.y - radius, radius * 2, radius * 2);
              else if (symbol === "diamond") { ctx.moveTo(point.x, point.y - radius); ctx.lineTo(point.x + radius, point.y); ctx.lineTo(point.x, point.y + radius); ctx.lineTo(point.x - radius, point.y); ctx.closePath(); }
              else ctx.arc(point.x, point.y, radius, 0, 2 * Math.PI);
              if (!child(markerProps, "noFill")) { ctx.fillStyle = services.color(child(markerProps, "solidFill")) ?? s.color; ctx.fill(); }
              if (stroke(child(markerProps, "ln"), s.color)) ctx.stroke();
            }
          } else {
            const center = categoryCoordinate(point.i) - groupSize / 2 + barSize / 2 + seriesIndex * barSize * (1 - overlap);
            const zero = valueCoordinate(clamp(0, range.min, range.max));
            const rect = horizontal ? { x: Math.min(zero, point.x), y: center - barSize / 2, width: Math.abs(point.x - zero), height: barSize }
              : { x: center - barSize / 2, y: Math.min(zero, point.y), width: barSize, height: Math.abs(point.y - zero) };
            if (!child(props, "noFill")) { ctx.fillStyle = services.color(child(props, "solidFill")) ?? s.color; ctx.fillRect(rect.x, rect.y, rect.width, rect.height); }
            const outline = child(props, "ln");
            if (outline && stroke(outline, s.color)) ctx.strokeRect(rect.x, rect.y, rect.width, rect.height);
            if (horizontal) point.y = center; else point.x = center;
          }
          pendingLabels.push({ s, i: point.i, value: point.value, x: point.x, y: point.y, base: valueCoordinate(clamp(0, range.min, range.max)) });
        }
      });
    } finally { ctx.restore(); }

    for (const label of pendingLabels) {
      const { s, i, value } = label;
      const seriesLabels = child(s.el, "dLbls"), plotLabels = child(type, "dLbls");
      const override = children(seriesLabels, "dLbl").find(el => numeric(el, "idx") === i)
        ?? children(plotLabels, "dLbl").find(el => numeric(el, "idx") === i);
      const sources = [override, seriesLabels, plotLabels];
      const property = (name: string) => sources.map(el => child(el, name)).find(Boolean);
      const enabled = (name: string) => { const el = property(name); return !!el && !["0", "false"].includes(el.getAttribute("val") ?? "1"); };
      if (enabled("delete") || (!flag(chart, "showDLblsOverMax") && (value < range.min || value > range.max))) continue;
      const format = property("numFmt")?.getAttribute("formatCode") ?? s.format;
      const parts = [enabled("showSerName") ? s.name : "", enabled("showCatName") ? s.categories[i] : "",
        enabled("showVal") ? formatChartNumber(value, format) : ""].filter(Boolean);
      const text = chartText(property("tx")) || parts.join(property("separator")?.textContent ?? "\n");
      if (!text) continue;
      const fontSize = setText(...sources), pos = property("dLblPos")?.getAttribute("val") ?? (line ? "t" : "outEnd");
      let x = label.x, y = label.y; const gap = fontSize * .35;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      if (pos === "ctr") { if (!line) { if (horizontal) x = (x + label.base) / 2; else y = (y + label.base) / 2; } }
      else if (["inBase", "inEnd", "outEnd"].includes(pos) && !line) {
        const end = horizontal ? x : y, sign = Math.sign(end - label.base) || 1;
        const position = pos === "inBase" ? label.base + sign * (gap + fontSize / 2)
          : end + sign * (pos === "inEnd" ? -1 : 1) * (gap + fontSize / 2);
        if (horizontal) { x = position; ctx.textAlign = pos === "outEnd" ? (sign > 0 ? "left" : "right") : "center"; } else y = position;
      } else if (pos === "l" || pos === "r") { x += (pos === "l" ? -1 : 1) * gap; ctx.textAlign = pos === "l" ? "right" : "left"; }
      else { y += (pos === "b" ? 1 : -1) * gap; ctx.textBaseline = pos === "b" ? "top" : "bottom"; }
      const lines = text.split("\n");
      lines.forEach((textLine, index) => ctx.fillText(textLine, x, y + (index - (ctx.textBaseline === "bottom" ? lines.length - 1 : 0)) * fontSize * 1.2));
    }

    if (titleText) {
      setText(title); ctx.textAlign = "center"; ctx.textBaseline = "top";
      ctx.fillText(titleText, frame.x + frame.width / 2, frame.y + 2 * pt);
    }
    if (legend) {
      const size = setText(legend), vertical = ["l", "r", "tr"].includes(legendPosition);
      const widths = visibleSeries.map(s => ctx.measureText(s.name).width + size * 2.5);
      let x = vertical ? (legendPosition === "l" ? frame.x + 2 * pt : frame.x + frame.width - legendWidth) : frame.x + Math.max(0, (frame.width - widths.reduce((a, b) => a + b, 0)) / 2);
      let y = legendPosition === "t" || legendPosition === "tr" ? frame.y + size : legendPosition === "b" ? frame.y + frame.height - size : frame.y + (frame.height - visibleSeries.length * size * 1.6) / 2;
      visibleSeries.forEach((s, i) => {
        ctx.fillStyle = s.color; ctx.fillRect(x, y - size * .25, size, size * .5);
        setText(legend); ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(s.name, x + size * 1.4, y);
        if (vertical) y += size * 1.6; else x += widths[i];
      });
    }
  } finally { ctx.restore(); }
  return true;
}
