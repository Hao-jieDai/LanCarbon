import { expect, it } from "vitest";
import { TabletResume } from "../src/tablet/resume";

it("keeps navigation metadata local to its workspace and keys reading positions by document revision", () => {
  const library = new TabletResume("first"), file = "file/id/first-hash";
  library.saveLayout({ tabs: ["file/id"], active: "file/id", section: "library", previews: [] });
  library.update(file, { index: 7, fraction: .45 });
  library.flush();
  const reopened = new TabletResume("first");
  expect(reopened.layout()?.active).toBe("file/id");
  expect(reopened.position(file)).toMatchObject({ index: 7, fraction: .45 });
  expect(reopened.position("file/id/replacement").index).toBe(0);
  const other = new TabletResume("second");
  expect(other.layout()).toBeUndefined();
  expect(other.position(file).fraction).toBe(0);
});

it("uses safe defaults for malformed preferences and clamps damaged positions", () => {
  const prefix = "lancarbon.tablet.resume.1/damaged/";
  localStorage.setItem(prefix + "layout", "{");
  localStorage.setItem(prefix + "note/id", JSON.stringify({ cursor: -4, editTop: "120", fraction: 200, index: 2.5 }));
  const restored = new TabletResume("damaged");
  expect(restored.layout()).toBeUndefined();
  expect(restored.position("note/id")).toEqual({ cursor: 0, editTop: 0, fraction: 1, index: 2 });
});
