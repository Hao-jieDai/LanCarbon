import { describe, it, expect } from "vitest";
import { syncReferenceNames, removeLibraryItem, libraryRemoval } from "../src/tablet/library";
import { emptyData, fileRefs } from "../src/tablet/model";
import { createNote } from "../src/shared/notes";
import { createBook } from "../src/shared/books";
import { annotationLink } from "../src/shared/annotations";
const id = "a".repeat(64) + ".png", time = "2026-11-07T00:00:00.000Z";
function workspace() {
  const data = emptyData();
  data.assets = [{ id, file: id, name: "original.png", mime: "image/png", size: 10, createdAt: time }];
  return data;
}
describe("tablet Library management", () => {
  it("renames edited Markdown/image and reference labels without changing paths or other aliases", () => {
    const data = workspace(), before = `![original.png](assets/${id})\n[old alias](assets/${id})`;
    data.notes = [createNote({ content: before })];
    const updated = syncReferenceNames(data, before, `![课堂图一](assets/${id})\n[old alias](assets/${id})`, time);
    expect(updated.assets[0].name).toBe("课堂图一");
    expect(updated.assets[0].id).toBe(id); expect([...fileRefs(updated)]).toEqual([...fileRefs(data)]);
    expect(updated.notes[0].content).toBe(before);
    const reference = syncReferenceNames(updated, `[old][ref]\n\n[ref]: assets/${id}`, `[new **label**][ref]\n\n[ref]: assets/${id}`, time);
    expect(reference.assets[0].name).toBe("new label");
    const ignored = syncReferenceNames(reference, "", `\`![wrong](assets/${id})\`\n\n\`\`\`md\n![wrong](assets/${id})\n\`\`\``, time);
    expect(ignored).toBe(reference);
    expect(syncReferenceNames(reference, `[x](assets/${id})`, `[y](assets/${id}) [z](assets/${id})`, time)).toBe(reference);
  });
  it("protects Notes, Book settings, bibliography and annotation return links before deletion", () => {
    const data = workspace(), { book, homeNote } = createBook("Course");
    data.books = [book]; data.notes = [homeNote]; book.settings.logo = `assets/${id}`;
    expect(() => removeLibraryItem(data, id)).toThrow(/still in use/);
    book.settings.logo = ""; homeNote.content = `![keep](assets/${id})`;
    expect(libraryRemoval(data, id).usages[0].location).toBe("Book: Course");
    expect(() => removeLibraryItem(data, id)).toThrow(/still in use/);
    homeNote.content = ""; book.settings.bibliography = [{ assetId: id, name: "sources.bib", entries: [] }];
    expect(() => removeLibraryItem(data, id)).toThrow(/still in use/);
    book.settings.bibliography = [];
    const docId = "import:" + "b".repeat(64) + ".pdf";
    data.documents.push({ id: docId, title: "Source", sha256: "b".repeat(64), relativePath: "Imports/" + "b".repeat(64) + ".pdf", format: "pdf", source: "import", size: 10, createdAt: time });
    data.assets[0].documentId = docId;
    homeNote.content = `[Return](${annotationLink(docId, "12345678-1234-1234-1234-123456789012")})`;
    expect(() => removeLibraryItem(data, docId)).toThrow(/still in use/);
    homeNote.content = "";
    const removed = removeLibraryItem(data, docId);
    expect(removed.documents).toHaveLength(0); expect(removed.assets).toHaveLength(0);
    expect(data.documents).toHaveLength(1);
  });
});
