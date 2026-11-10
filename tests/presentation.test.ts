// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { checkPresentationSync, documentMime, libraryFormat } from "../src/shared/library";
import { validatePresentation } from "../src/shared/presentationArchive";
import { savedReaderTabs } from "../src/shared/readerTabs";
import { epubFixture } from "./fixtures/library";

describe("presentation documents", () => {
  it("recognizes original PowerPoint packages and rejects a renamed EPUB or a truncated ZIP", () => {
    const bytes = readFileSync("tests/fixtures/course-slides.pptx");
    expect(validatePresentation(bytes).items.has("ppt/slides/slide2.xml")).toBe(true);
    expect(() => validatePresentation(epubFixture())).toThrow(/PowerPoint/);
    expect(() => validatePresentation(bytes.subarray(0, -1))).toThrow();
  });
  it("keeps PPTX tabs and identifies attachments regardless of extension case", () => {
    const entry = { id: "import:" + "a".repeat(64) + ".pptx", name: "Seminar.PPTX", format: "pptx" };
    expect(libraryFormat({name:entry.name, mime:documentMime.pptx})).toBe("pptx");
    expect(savedReaderTabs([entry])).toEqual([entry]);
  });
  it("preserves sync with older peers until the Library has a presentation", () => {
    expect(() => checkPresentationSync([{format:"pdf"}], false)).not.toThrow();
    expect(() => checkPresentationSync([{format:"pptx"}], false)).toThrow(/Update/);
    expect(() => checkPresentationSync([{format:"pptx"}], true)).not.toThrow();
  });
});
