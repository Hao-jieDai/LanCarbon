import { describe, it, expect } from "vitest";
import { appendTranslationText } from "../src/shared/translation";
describe("continuous translation source", () => {
  it("joins passages in selection order with normalized page whitespace", () => {
    expect(appendTranslationText("The policy\nreduced", "\n emissions. ")).toBe("The policy reduced emissions.");
    expect(appendTranslationText("Evidence from 2007.", "Another study in 2012.")).toBe("Evidence from 2007. Another study in 2012.");
    expect(appendTranslationText("", "First passage.")).toBe("First passage.");
  });
  it("retains intentional repeats and hard hyphens, and removes soft hyphens", () => {
    expect(appendTranslationText("Very", "very important.")).toBe("Very very important.");
    expect(appendTranslationText("A cross-sectional", "sample.")).toBe("A cross-sectional sample.");
    expect(appendTranslationText("invest\u00ad\nment", "costs")).toBe("investment costs");
  });
  it("accepts 6,000 characters across pages and counts the joining space", () => {
    const firstPage = "a".repeat(3000);
    const nextPage = "b".repeat(2999);
    expect(appendTranslationText(firstPage, nextPage)).toBe(firstPage + " " + nextPage);
    expect(() => appendTranslationText(firstPage, nextPage + "b")).toThrow(/6,000/);
  });
  it("counts words across page breaks and accepts exactly 1,000", () => {
    const firstPage = "one\n".repeat(600);
    const nextPage = "two\t".repeat(400);
    expect(appendTranslationText(firstPage, nextPage)).toBe(("one ".repeat(600) + "two ".repeat(400)).trim());
    expect(() => appendTranslationText(firstPage, nextPage + "more")).toThrow(/1,000/);
  });
});
