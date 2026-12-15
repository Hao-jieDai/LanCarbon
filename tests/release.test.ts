// @vitest-environment node
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { RELEASE_VERSION } from "../src/shared/notes";

describe("release metadata", () => {
  it("keeps lasting PDF export instructions in the tutorial and release highlights in ReadMe", () => {
    const starter = JSON.parse(readFileSync(path.join(process.cwd(), "resources", "starter-content", "notes.json"), "utf8"));
    for (const id of ["tutorial-note-s1-interface", "tutorial-note-s2-preview", "tutorial-note-s2-export"]) {
      const page = starter.notes.find((note: { id: string }) => note.id === id);
      expect(page.content.split("**Export PDF**").length).toBeGreaterThanOrEqual(3);
      expect(page.content).not.toContain("disappearing mouse"); expect(page.content).not.toContain(RELEASE_VERSION);
    }
    const guide = starter.notes.find((note: { id: string }) => note.id === "tutorial-note-s2-export").content;
    expect(guide).toContain("does not include descendants"); expect(guide).toContain("不包含其子页面");
    const readme = readFileSync(path.join(process.cwd(), "README.md"), "utf8");
    expect(readme).toContain(`### What's new in ${RELEASE_VERSION}`); expect(readme).toContain(`### ${RELEASE_VERSION} 的主要更新`);
    expect(readme).not.toContain("Resource-dialog fix"); expect(readme).not.toContain("Source-linked amounts");
    expect(guide).toContain("**PDFs**");
    const storage = starter.notes.find((note: { id: string }) => note.id === "tutorial-note-s1-storage").content;
    expect(storage.split("├─ PDFs").length).toBe(3); expect(storage).toContain("existing PDFs are not moved");
    const tour = starter.notes.find((note: { id: string }) => note.id === "tutorial-note-s1-interface").content;
    expect(tour).toContain("The top bar opens **Notes**, **Books**, **Workshop** and **Library**");
    expect(tour).toContain("顶栏可以打开 **Notes、Books、Workshop、Library**");
  });
  it("documents sorting, folding and Ctrl+Q bilingually without version history in the tutorial", () => {
    const starter = JSON.parse(readFileSync(path.join(process.cwd(), "resources", "starter-content", "notes.json"), "utf8"));
    const tour = starter.notes.find((note: { id: string }) => note.id === "tutorial-note-s1-interface").content;
    const [english, chinese] = tour.split("\n---\n");
    for (const phrase of ["**Notes / Books**", "**Ctrl+Q**", "**Last modified**", "**Date created**", "**Name (A–Z)**"]) {
      expect(english).toContain(phrase); expect(chinese).toContain(phrase);
    }
    expect(tour).toContain("Each Book remembers its folded branches across restarts");
    expect(tour).toContain("每本 Book 分别记住折叠状态");
    const content = starter.notes.map((note: { content: string }) => note.content).join("\n");
    expect(content).not.toMatch(/\*\*(?:Notes \/ )?Jupyter Book\*\*/u);
    expect(content).not.toContain(`LanCarbon ${RELEASE_VERSION}`);
  });

  it("explains Library shortcuts and batch tools in both halves of the guide", () => {
    const starter = JSON.parse(readFileSync(path.join(process.cwd(), "resources", "starter-content", "notes.json"), "utf8"));
    const guide = starter.notes.find((note: { id: string }) => note.id === "tutorial-note-s6-library").content;
    const sections = guide.split("\n---\n");
    expect(sections).toHaveLength(2);
    for (const section of sections) {
      for (const label of ["Ctrl", "Shift", "Ctrl+A", "Esc", "Batch select", "Move selected", "Export selected", "Delete selected"]) {
        expect(section).toContain("**" + label + "**");
      }
      expect(section).not.toContain(RELEASE_VERSION);
    }
  });

  it("keeps the package and built-in ReadMe versions aligned", () => {
    const packageJson = JSON.parse(readFileSync(path.join(process.cwd(), "package.json"), "utf8")) as { name: string; version: string; build: { appId: string; productName: string; nsis: { include: string } } };
    expect(packageJson.version).toBe(RELEASE_VERSION);
    const lock = JSON.parse(readFileSync(path.join(process.cwd(), "package-lock.json"), "utf8"));
    expect(lock.version).toBe(RELEASE_VERSION);
    expect(lock.packages[""].version).toBe(RELEASE_VERSION);
    expect(packageJson.name).toBe("lancarbon");
    expect(packageJson.build.appId).toBe("cn.lancarbon.desktop");
    expect(packageJson.build.productName).toBe("LanCarbon");
    expect(packageJson.build.nsis.include).toBe("build/installer.nsh");
    const installer = readFileSync(path.join(process.cwd(), "build", "installer.nsh"), "utf8");
    for (const folder of ["Application", "Data", "Config", "Cache", "Temp", "Builds", "Exports", "PDFs", "Tools"]) expect(installer).toContain(folder);
    expect(installer).toContain('StrCpy $INSTDIR "D:\\LanCarbon"');
  });

  it("packages the complete first-run tutorial without a personal publishing binding", () => {
    const starter = JSON.parse(readFileSync(path.join(process.cwd(), "resources", "starter-content", "notes.json"), "utf8"));
    const book = starter.books.find((item: { id: string }) => item.id === "lancarbon-from-zero-to-one");
    expect(book.settings.title).toBe("LanCarbon: From 0 to 1");
    expect(book.pages["tutorial-page-s6"].children).toEqual(["tutorial-page-s6-library", "tutorial-page-s6-pdf"]);
    expect(book.rootPageIds.at(-1)).toBe("tutorial-page-s7");
    expect(book.pages["tutorial-page-s7"].children).toEqual(["workspaces", "ai-settings", "chat", "translation", "usage", "knowledge"].map(name => `tutorial-page-s6-${name}`));
    expect(starter.notes.find((note: { id: string }) => note.id === "tutorial-note-s6-pdf").content).toContain("Stop OCR");
    expect(book.pages["tutorial-page-s6-pdf"].noteId).toBe("tutorial-note-s6-pdf");
    expect(book.pages["tutorial-page-s1"].children).toContain("tutorial-page-s6-recovery");
    expect(book.pages["tutorial-page-s6-epub"]).toBeUndefined();
    expect(book.pages["tutorial-page-s6-retrieval"]).toBeUndefined();
    expect(book.settings.publishing).toBeUndefined();
    const bookNoteIds = new Set(Object.values(book.pages).map((page: unknown) => (page as { noteId: string }).noteId));
    const content = starter.notes.filter((note: { id: string }) => bookNoteIds.has(note.id)).map((note: { content: string }) => note.content).join("\n");
    expect(content).not.toMatch(/^##\s*(English|中文)\s*$/imu);
    const home = starter.notes.find((note: { id: string }) => note.id === "tutorial-note-home");
    expect(home.content).toContain(":width: 50%\n:align: center");
    const assets = JSON.parse(readFileSync(path.join(process.cwd(), "resources", "starter-content", "assets.json"), "utf8"));
    expect(assets.assets.length).toBeGreaterThanOrEqual(11);
    for (const asset of assets.assets) {
      const file = asset.file ?? asset.id;
      const bytes = readFileSync(path.join(process.cwd(), "resources", "starter-content", "assets", file));
      expect(bytes.length).toBe(asset.size);
      expect(createHash("sha256").update(bytes).digest("hex")).toBe(path.parse(file).name);
    }
    const logo = assets.assets.find((asset: { id: string }) => asset.id === "8405f88769f513467cc1aa25973fa97e6ad60427ff943279ab2d299a3d70ca75.png");
    expect(home.content).toContain("assets/" + logo.id);
    expect(home.content).toContain(":alt: LanCarbon logo");
    const tourImage = /!\[LanCarbon main workspace\]\(assets\/([a-f\d]+\.png)\)/u.exec(
      starter.notes.find((note: { id: string }) => note.id === "tutorial-note-s1-interface").content
    );
    expect(tourImage).toBeTruthy();
    const mainWorkspace = assets.assets.find((asset: { id: string }) => asset.id === tourImage![1]);
    const readme = readFileSync(path.join(process.cwd(), "README.md"), "utf8");
    expect(readme).toContain(`<img src="resources/starter-content/assets/${logo.file}" alt="LanCarbon"`);
    expect(readme).toContain('srcset="public/logo-dark.png"');
    expect(readme).toContain(`resources/starter-content/assets/${mainWorkspace.file}`);
    const light = readFileSync("public/icon.png");
    const dark = readFileSync("public/icon-dark.png");
    expect(light.equals(readFileSync("build/icon.png"))).toBe(true);
    const signedLogo = readFileSync(path.join("resources/starter-content/assets", logo.file));
    expect(signedLogo.equals(readFileSync("harmony/AppScope/resources/base/media/app_icon.png"))).toBe(true);
    expect(signedLogo.equals(light)).toBe(false);
    expect(light.equals(dark)).toBe(false);
    for (const png of [light, dark, readFileSync("public/logo-dark.png"), signedLogo]) {
      expect(png[25]).toBe(6); // PNG truecolor with alpha
    }
  });

  it("uses the signed artwork only for large shell icons and keeps the window icon separate", () => {
    const { build } = JSON.parse(readFileSync("package.json", "utf8"));
    expect(build.files).toContain("build/icon.ico");
    expect(build.win.icon).toBe("build/desktop.ico");
    const sizes = [16, 24, 32, 48, 64, 128, 256];
    const frames = (ico: Buffer) => {
      expect(ico.readUInt16LE(4)).toBe(sizes.length);
      return sizes.map((size, index) => {
        const entry = 6 + index * 16;
        expect(ico[entry] || 256).toBe(size);
        const start = ico.readUInt32LE(entry + 12);
        const png = ico.subarray(start, start + ico.readUInt32LE(entry + 8));
        expect(png.readUInt32BE(16)).toBe(size);
        expect(png.readUInt32BE(20)).toBe(size);
        expect(png[25]).toBe(6);
        return png;
      });
    };
    const plain = frames(readFileSync("build/icon.ico"));
    frames(readFileSync(build.win.icon)).forEach((frame, index) => {
      expect(frame.equals(plain[index])).toBe(sizes[index] < 48);
    });
  });
});
