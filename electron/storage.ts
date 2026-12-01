import { promises as fs } from "node:fs";
import { withAssetCatalog } from "./asset-catalog-lock";
import { createHash, randomUUID } from "node:crypto";
import path from "node:path";
import { createEmptyWorkspace, MAX_BOOK_PAGES, MAX_BOOKS, normalizeBooks, validateWorkspace } from "../src/shared/books";
import { normalizeNotes } from "../src/shared/notes";
import type { Note, WindowPreferences, WorkspaceFile } from "../src/shared/types";
import { validateBibliographies } from "../src/shared/bibliography";
import { syncManagedTutorial } from "../src/shared/managedTutorial";
import { ASSET_ID, type Asset } from "../src/shared/assets";

class ManagedStarterSyncError extends Error {}
class UnsupportedWorkspaceVersionError extends Error {}
class InvalidWorkspaceFileError extends Error {}

async function renameWorkspace(from: string, to: string): Promise<void> {
  for (let attempt = 0; ; attempt++) {
    try { await fs.rename(from, to); return; }
    catch (error) {
      if (attempt >= 5 || !["EPERM", "EACCES", "EBUSY"].includes((error as NodeJS.ErrnoException).code ?? "")) throw error;
      await new Promise(resolve => setTimeout(resolve, 25 * 2 ** attempt));
    }
  }
}

function assertSupportedVersion(parsed: unknown): void {
  if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
    const version = (parsed as { version?: unknown }).version;
    if (version !== undefined && version !== 1 && version !== 2) throw new UnsupportedWorkspaceVersionError("This workspace uses an unsupported data format. Open it with a compatible LanCarbon version or restore a verified backup to a separate folder. The existing file has not been changed.");
  }
}

export class NotesStore {
  private readonly notesPath: string;
  private readonly preferencesPath: string;
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(private readonly dataDirectory: string, private readonly starterContentDirectory?: string, private readonly assetDirectory = path.join(dataDirectory, "assets")) {
    this.notesPath = path.join(dataDirectory, "notes.json");
    this.preferencesPath = path.join(dataDirectory, "window.json");
  }

  private serial<T>(action: () => Promise<T>): Promise<T> {
    // Always acquire the resource lock first: asset deletion may call back into this store.
    return withAssetCatalog(this.dataDirectory, () => {
      const work = this.writeQueue.then(action);
      this.writeQueue = work.then(() => undefined, () => undefined); return work;
    });
  }

  async loadWorkspace(): Promise<{ workspace: WorkspaceFile; isFirstRun: boolean; migrated: boolean }> {
    return this.serial(() => this.loadWorkspaceUnlocked());
  }

  private async loadWorkspaceUnlocked(): Promise<{ workspace: WorkspaceFile; isFirstRun: boolean; migrated: boolean }> {
    try {
      const raw = await fs.readFile(this.notesPath, "utf8");
      const parsed = JSON.parse(raw) as Partial<WorkspaceFile> & { version?: number };
      assertSupportedVersion(parsed);
      if (parsed?.version === 2 && Array.isArray(parsed.notes) && Array.isArray(parsed.books)) {
        const notes = normalizeNotes(parsed.notes);
        const workspace: WorkspaceFile = { version: 2, notes, books: normalizeBooks(parsed.books, notes) };
        const managed = await this.syncManagedStarter(workspace);
        if (managed.changed) {
          try { await this.writeWorkspaceFile(managed.workspace); }
          catch (error) { throw new ManagedStarterSyncError(error instanceof Error ? error.message : "Failed to save the system tutorial update"); }
        }
        return { workspace: managed.workspace, isFirstRun: false, migrated: false };
      }
      if (Array.isArray(parsed?.notes)) {
        const managed = await this.syncManagedStarter(createEmptyWorkspace(normalizeNotes(parsed.notes)));
        return { workspace: managed.workspace, isFirstRun: false, migrated: true };
      }
      if (Array.isArray(parsed)) {
        const managed = await this.syncManagedStarter(createEmptyWorkspace(normalizeNotes(parsed)));
        return { workspace: managed.workspace, isFirstRun: false, migrated: true };
      }
      throw new InvalidWorkspaceFileError("Unrecognized workspace file version");
    } catch (error) {
      if (error instanceof ManagedStarterSyncError || error instanceof UnsupportedWorkspaceVersionError) throw error;
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        const starter = await this.loadStarterContent();
        return { workspace: starter ?? createEmptyWorkspace(), isFirstRun: true, migrated: false };
      }
      // Sharing/permission failures are not corrupt JSON and must never produce an empty workspace.
      if (!(error instanceof SyntaxError || error instanceof InvalidWorkspaceFileError)) throw error;
      await this.backupCorruptedFile();
      return { workspace: createEmptyWorkspace(), isFirstRun: false, migrated: false };
    }
  }

  private async loadStarterContent(): Promise<WorkspaceFile | undefined> {
    if (!this.starterContentDirectory) return undefined;
    const workspace = await this.readStarterWorkspace();
    if (!workspace) return undefined;
    await this.syncStarterAssets();
    return workspace;
  }

  private async readStarterWorkspace(): Promise<WorkspaceFile | undefined> {
    if (!this.starterContentDirectory) return undefined;
    const starterWorkspace = path.join(this.starterContentDirectory, "notes.json");
    if (!(await fs.stat(starterWorkspace).catch(() => null))?.isFile()) return undefined;
    const parsed = JSON.parse(await fs.readFile(starterWorkspace, "utf8")) as Partial<WorkspaceFile>;
    if (parsed.version !== 2 || !Array.isArray(parsed.notes) || !Array.isArray(parsed.books)) throw new Error("Invalid starter workspace");
    const notes = normalizeNotes(parsed.notes);
    const workspace: WorkspaceFile = { version: 2, notes, books: normalizeBooks(parsed.books, notes) };
    if (validateWorkspace(workspace).length) throw new Error("Invalid starter workspace structure");
    return workspace;
  }

  private async syncManagedStarter(workspace: WorkspaceFile): Promise<{ workspace: WorkspaceFile; changed: boolean }> {
    try {
      const starter = await this.readStarterWorkspace();
      if (!starter) return { workspace, changed: false };
      const result = syncManagedTutorial(workspace, starter);
      await this.syncStarterAssets();
      return result;
    } catch (error) { throw new ManagedStarterSyncError(error instanceof Error ? error.message : "Failed to synchronize the system tutorial"); }
  }

  private async syncStarterAssets(): Promise<void> {
    return withAssetCatalog(this.dataDirectory, () => this.syncStarterAssetsUnlocked());
  }

  private async syncStarterAssetsUnlocked(): Promise<void> {
    if (!this.starterContentDirectory) return;
    const sourceManifest = path.join(this.starterContentDirectory, "assets.json");
    if (!(await fs.stat(sourceManifest).catch(() => null))?.isFile()) return;
    const parsed = JSON.parse(await fs.readFile(sourceManifest, "utf8")) as { version?: number; assets?: Asset[] };
    if (parsed.version !== 1 || !Array.isArray(parsed.assets) || !parsed.assets.every(asset => ASSET_ID.test(asset.id) && ASSET_ID.test(asset.file ?? asset.id))) throw new Error("Invalid starter asset catalog");
    const officialAssets = parsed.assets;
    let existing: Asset[] = [];
    try {
      const catalog = JSON.parse(await fs.readFile(path.join(this.dataDirectory, "assets.json"), "utf8")) as { version?: number; assets?: Asset[] };
      if (catalog.version !== 1 || !Array.isArray(catalog.assets) || !catalog.assets.every(asset => ASSET_ID.test(asset.id) && ASSET_ID.test(asset.file ?? asset.id))) throw new Error("Invalid asset catalog");
      existing = catalog.assets;
    } catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
    const officialIds = new Set(officialAssets.map(asset => asset.id));
    const supersededOfficialFiles = existing
      .filter(asset => officialIds.has(asset.id) && !officialAssets.some(official => official.id === asset.id && (official.file ?? official.id) === (asset.file ?? asset.id)))
      .map(asset => asset.file ?? asset.id);
    const merged = [...existing.filter(asset => !officialIds.has(asset.id)), ...officialAssets];
    const destinationAssets = this.assetDirectory;
    await fs.mkdir(destinationAssets, { recursive: true });
    for (const asset of officialAssets) {
      const file = asset.file ?? asset.id;
      const source = path.join(this.starterContentDirectory, "assets", file);
      const destination = path.join(destinationAssets, file);
      const expectedHash = path.parse(file).name;
      const current = await fs.readFile(destination).catch(() => undefined);
      if (!current || createHash("sha256").update(current).digest("hex") !== expectedHash) {
        await fs.copyFile(source, `${destination}.starter.tmp`);
        await fs.rm(destination, { force: true });
        await fs.rename(`${destination}.starter.tmp`, destination);
      }
    }
    const manifest = path.join(this.dataDirectory, "assets.json");
    const serialized = JSON.stringify({ version: 1, assets: merged }, null, 2);
    const currentManifest = await fs.readFile(manifest, "utf8").catch(() => undefined);
    if (currentManifest !== serialized) {
      await fs.writeFile(`${manifest}.starter.tmp`, serialized, "utf8");
      await fs.rename(`${manifest}.starter.tmp`, manifest);
    }
    const retainedFiles = new Set(merged.map(asset => asset.file ?? asset.id));
    await Promise.all(supersededOfficialFiles
      .filter(file => !retainedFiles.has(file))
      .map(file => fs.rm(path.join(destinationAssets, file), { force: true }).catch(() => undefined)));
  }

  async saveWorkspace(input: unknown): Promise<void> {
    if (!input || typeof input !== "object") throw new TypeError("Workspace data must be an object");
    const candidate = input as Partial<WorkspaceFile>;
    if (candidate.version !== 2 || !Array.isArray(candidate.notes) || !Array.isArray(candidate.books)) throw new TypeError("Invalid workspace data version");
    if (candidate.notes.length > 10_000) throw new TypeError("Note count exceeds the limit");
    if (!this.hasValidBookShape(candidate.books)) throw new TypeError("Book data contains invalid fields");
    const valid = candidate.notes.every(value => {
      if (!value || typeof value !== "object") return false;
      const note = value as Partial<Note>;
      return typeof note.id === "string" && note.id.length > 0 && note.id.length <= 200
        && typeof note.title === "string" && note.title.length <= 120
        && typeof note.content === "string" && note.content.length <= 2_000_000
        && typeof note.pinned === "boolean"
        && typeof note.createdAt === "string" && !Number.isNaN(Date.parse(note.createdAt))
        && typeof note.updatedAt === "string" && !Number.isNaN(Date.parse(note.updatedAt))
        && Array.isArray(note.tags) && note.tags.length <= 12
        && note.tags.every(tag => typeof tag === "string" && tag.length <= 40);
    });
    if (!valid) throw new TypeError("Note data contains invalid fields");
    const workspace: WorkspaceFile = { version: 2, notes: normalizeNotes(candidate.notes), books: candidate.books };
    const workspaceErrors = validateWorkspace(workspace);
    if (workspaceErrors.length) throw new TypeError(workspaceErrors.join("\n"));
    return this.serial(() => this.writeWorkspaceFile(workspace));
  }

  private hasValidBookShape(books: unknown[]): books is WorkspaceFile["books"] {
    const validString = (value: unknown, maximum: number) => typeof value === "string" && value.length <= maximum;
    const validOptional = (value: unknown, maximum: number) => value === undefined || validString(value, maximum);
    const validAuthors = (value: unknown) => Array.isArray(value) && value.length <= 50 && value.every(author => author && typeof author === "object" && validString((author as { name?: unknown }).name, 200));
    const validStrings = (value: unknown, maximum = 100) => Array.isArray(value) && value.length <= maximum && value.every(item => validString(item, 200));
    if (books.length > MAX_BOOKS) return false;
    return books.every(raw => {
      if (!raw || typeof raw !== "object") return false;
      const book = raw as Record<string, unknown>;
      if (!validString(book.id, 200) || !(book.id as string) || !book.settings || typeof book.settings !== "object" || !book.pages || typeof book.pages !== "object" || Array.isArray(book.pages)) return false;
      const settings = book.settings as Record<string, unknown>;
      const publishing = settings.publishing as Record<string, unknown> | undefined;
      const validPublishing = publishing === undefined || (publishing && typeof publishing === "object"
        && validString(publishing.repository, 300) && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(publishing.repository as string)
        && validString(publishing.repositoryUrl, 1_000) && /^https:\/\/github\.com\//.test(publishing.repositoryUrl as string)
        && validOptional(publishing.pagesUrl, 1_000) && validString(publishing.branch, 100)
        && (publishing.visibility === "PUBLIC" || publishing.visibility === "PRIVATE")
        && validString(publishing.initializedAt, 100) && !Number.isNaN(Date.parse(publishing.initializedAt as string))
        && (publishing.lastPublishedAt === undefined || (validString(publishing.lastPublishedAt, 100) && !Number.isNaN(Date.parse(publishing.lastPublishedAt as string))))
        && (publishing.lastCommit === undefined || (validString(publishing.lastCommit, 40) && /^[a-f0-9]{7,40}$/i.test(publishing.lastCommit as string))));
      if (!validString(settings.title, 200) || !validAuthors(settings.authors) || !validStrings(settings.keywords)
        || ![settings.subtitle, settings.siteTitle].every(value => validOptional(value, 500))
        || ![settings.description, settings.github].every(value => validOptional(value, 2_000))
        || ![settings.license, settings.logo, settings.favicon].every(value => validOptional(value, 500)) || !validateBibliographies(settings.bibliography) || !validPublishing) return false;
      const pageEntries = Object.entries(book.pages as Record<string, unknown>);
      if (pageEntries.length > MAX_BOOK_PAGES || !validStrings(book.rootPageIds, MAX_BOOK_PAGES) || !validString(book.homePageId, 200)
        || !validString(book.createdAt, 100) || !validString(book.updatedAt, 100)) return false;
      return pageEntries.every(([, rawPage]) => {
        if (!rawPage || typeof rawPage !== "object") return false;
        const page = rawPage as Record<string, unknown>;
        const metadata = page.metadata as Record<string, unknown> | undefined;
        return validString(page.id, 200) && validString(page.noteId, 200) && (page.sourceType === "markdown" || page.sourceType === "notebook")
          && (page.isSection === undefined || page.isSection === true)
          && validString(page.exportPath, 500) && typeof page.showInToc === "boolean" && validStrings(page.children, MAX_BOOK_PAGES)
          && metadata !== undefined && typeof metadata === "object" && !Array.isArray(metadata)
          && validOptional(metadata.shortTitle, 200) && validOptional(metadata.description, 2_000) && validOptional(metadata.date, 50) && validOptional(metadata.label, 200)
          && (metadata.authors === undefined || validAuthors(metadata.authors)) && (metadata.keywords === undefined || validStrings(metadata.keywords));
      });
    });
  }

  private async writeWorkspaceFile(workspace: WorkspaceFile): Promise<void> {
    await fs.mkdir(this.dataDirectory, { recursive: true });
    try { assertSupportedVersion(JSON.parse(await fs.readFile(this.notesPath, "utf8"))); }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
    // Keep the full original workspace before the one-time guide consolidation.
    if (workspace.books.some(book => book.phase2GuideRevision === 1)) {
      try {
        const previous = await fs.readFile(this.notesPath, "utf8");
        const previousBooks = (JSON.parse(previous) as Partial<WorkspaceFile>).books ?? [];
        if (workspace.books.some(book => book.phase2GuideRevision === 1
          && previousBooks.some(old => old.id === book.id && old.phase2GuideRevision !== 1))) {
          await fs.writeFile(path.join(this.dataDirectory, `notes.before-phase2-consolidation-${Date.now()}.json`), previous, { encoding: "utf8", flag: "wx" });
        }
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      }
    }
    const temporaryPath = `${this.notesPath}.${randomUUID()}.tmp`;
    try {
      await fs.writeFile(temporaryPath, JSON.stringify(workspace, null, 2), { encoding: "utf8", flag: "wx" });
      await renameWorkspace(temporaryPath, this.notesPath);
    } finally { await fs.rm(temporaryPath, { force: true }).catch(() => undefined); }
  }

  async loadWindowPreferences(): Promise<WindowPreferences | null> {
    try {
      const value = JSON.parse(await fs.readFile(this.preferencesPath, "utf8")) as Partial<WindowPreferences>;
      if (typeof value.width !== "number" || typeof value.height !== "number") return null;
      return {
        width: Math.max(900, value.width),
        height: Math.max(600, value.height),
        ...(typeof value.x === "number" ? { x: value.x } : {}),
        ...(typeof value.y === "number" ? { y: value.y } : {}),
        maximized: Boolean(value.maximized)
      };
    } catch {
      return null;
    }
  }

  async saveWindowPreferences(value: WindowPreferences): Promise<void> {
    await fs.mkdir(this.dataDirectory, { recursive: true });
    await fs.writeFile(this.preferencesPath, JSON.stringify(value, null, 2), "utf8");
  }

  private async backupCorruptedFile(): Promise<void> {
    try {
      await renameWorkspace(this.notesPath, `${this.notesPath}.corrupt-${Date.now()}`);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }
}
