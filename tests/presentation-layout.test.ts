import { describe, expect, it } from "vitest";
import { directChild, drawingText, paragraphProperties, prepareCanvas, staticDrawing, tableTextProperties, wrapDrawingLine } from "../src/shared/presentationLayout";

const xml = (source: string) => new DOMParser().parseFromString(source, "application/xml");
const context = () => ({ measureText: (s: string) => ({ width: Array.from(s).length }) }) as CanvasRenderingContext2D;

describe("PowerPoint static layout", () => {
  it("keeps decorative fills independent of the nested outline and preserves fallback z-order", () => {
    const doc = staticDrawing(xml('<tree xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"><sp><solidFill/><ln><noFill/></ln></sp><mc:AlternateContent><mc:Choice><math/></mc:Choice><mc:Fallback><pic/></mc:Fallback></mc:AlternateContent><end/></tree>'));
    const tree = doc.documentElement;
    expect(Array.from(tree.children, child => child.localName)).toEqual(["sp", "pic", "end"]);
    expect(directChild(tree.children[0], "solidFill")).toBeTruthy();
    expect(directChild(tree.children[0], "noFill")).toBeFalsy();
  });
  it("resolves the shared master field independently for simultaneous slides", () => {
    const field = xml('<fld type="slidenum"/>').documentElement;
    const first = context(), last = context();
    prepareCanvas(first, 4);
    prepareCanvas(last, 17);
    expect(drawingText(first, field, "‹#›")).toBe("4");
    expect(drawingText(last, field, "‹#›")).toBe("17");
    field.setAttribute("type", "datetime1");
    expect(drawingText(last, field, "Monday")).toBe("Monday");
  });
  it("inherits level alignment and slide spacing while retaining paragraph overrides", () => {
    const ctx = context();
    prepareCanvas(ctx, 1, xml('<defaultTextStyle><lvl2pPr algn="l"><lnSpc/><spcAft/></lvl2pPr></defaultTextStyle>').documentElement);
    const para = xml('<p><pPr lvl="1" marL="450"><spcAft val="0"/></pPr></p>').documentElement;
    const style = xml('<lstStyle><lvl2pPr algn="ctr" marL="100"/></lstStyle>').documentElement;
    const props = paragraphProperties(ctx, para, style)!;
    expect([props.getAttribute("algn"), props.getAttribute("marL")]).toEqual(["ctr","450"]);
    expect(directChild(props, "lnSpc")).toBeTruthy();
    expect(directChild(props, "spcAft")?.getAttribute("val")).toBe("0");
  });
  it("uses table cell alignment and margins when laying out the text", () => {
    const cell = xml('<tc><txBody><bodyPr/></txBody><tcPr marT="900" anchor="ctr"/></tc>').documentElement;
    const props = tableTextProperties(cell.children[0])!;
    expect([props.getAttribute("anchor"), props.getAttribute("tIns")]).toEqual(["ctr","900"]);
  });
  it("wraps Chinese with closing punctuation and preserves spaces and formatting boundaries", () => {
    const fontInfo = {fontStr: "12px serif", szPx: 12};
    const runs = ["甲乙", "丙，", "X Y"].map(text => ({text, fontInfo}));
    const lines = wrapDrawingLine(context(), runs, 3).map(line => line.runs.map(run => run.text).join(""));
    expect(lines.join("")).toBe("甲乙丙，X Y");
    expect(lines[0]).toBe("甲乙");
    expect(lines[1]).toBe("丙，X ");
  });
});
