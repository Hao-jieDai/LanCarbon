import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { LibraryWorkspace } from "../src/components/LibraryWorkspace";
import type { LibraryEntry } from "../src/shared/library";
import type { NotesDesktopApi } from "../src/shared/types";

const entries: LibraryEntry[] = ["A", "B", "C", "D", "E"].map(id => ({
  id, name: id + ".pdf", createdAt: "2026-12-10", format: "pdf", source: id === "E" ? "existing-resource" : "import",
  size: 5, mime: "application/pdf", systemManaged: id === "B"
}));
const row = (id: string) => screen.getByRole("button", { name: id + ".pdf" });
const check = (id: string) => screen.getByRole("checkbox", { name: "Select " + id + ".pdf" });
const tools = () => screen.queryByRole("group", { name: "Library selection" });
const all = (target: HTMLElement) => fireEvent.keyDown(target, { ctrlKey: true, key: "a" });

async function setup() {
  const onSelect = vi.fn(), remove = vi.fn();
  window.notesDesktop = { library: { list: async () => ({ ok: true, entries }), remove } } as unknown as NotesDesktopApi;
  render(<div className="app-shell">
    <LibraryWorkspace notes={[]} books={[]} collection="all" selectedId={null} onSelect={onSelect}
      onCollectionChange={vi.fn()} onNavigate={vi.fn()} onOpenSidebar={vi.fn()}/>
  </div>);
  await screen.findByRole("button", { name: "A.pdf" });
  return { onSelect, remove };
}

it("extends a preview with Ctrl, selects anchored ranges in either direction and skips built-in resources", async () => {
  const { onSelect, remove } = await setup();
  fireEvent.click(row("A"));
  expect(onSelect).toHaveBeenCalledWith("A");
  expect(tools()).toBeNull();
  fireEvent.click(row("D"), { ctrlKey: true });
  expect(tools()).toHaveTextContent("2 selected");
  expect(check("A")).toBeChecked();
  fireEvent.click(row("C"), { shiftKey: true });
  expect(check("A")).not.toBeChecked();
  expect(check("C")).toBeChecked();
  expect(check("D")).toBeChecked();
  fireEvent.click(check("A"), { shiftKey: true });
  expect(tools()).toHaveTextContent("3 selected");
  expect(check("B")).toBeDisabled();
  expect(check("B")).not.toBeChecked();
  fireEvent.click(row("E"), { ctrlKey: true, shiftKey: true });
  expect(tools()).toHaveTextContent("4 selected");
  expect(screen.getByRole("button", { name: "Move selected" })).toBeDisabled();
  fireEvent.keyDown(row("E"), { key: "Delete" });
  expect(remove).not.toHaveBeenCalled();
  fireEvent.keyDown(row("E"), { key: "Escape" });
  expect(tools()).toBeNull();
  fireEvent.click(check("D"));
  expect(tools()).toHaveTextContent("1 selected");
  fireEvent.click(check("D"));
  expect(tools()).toBeNull();
});

it("scopes Ctrl+A to the active file list, excluding search, dialogs and readers", async () => {
  await setup();
  const search = screen.getByLabelText("Find Library resource");
  all(search);
  expect(tools()).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "New folder" }));
  all(document.body);
  expect(tools()).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  const shell = document.querySelector(".app-shell")!;
  shell.classList.add("reader-active");
  all(document.body);
  expect(tools()).toBeNull();
  shell.classList.remove("reader-active");
  all(document.body);
  expect(tools()).toHaveTextContent("4 selected");
  fireEvent.change(search, { target: { value: "D.pdf" } });
  expect(tools()).toBeNull();
  all(row("D"));
  expect(tools()).toHaveTextContent("1 selected");
  expect(screen.getByRole("button", { name: "Move selected" })).toBeEnabled();
  fireEvent.click(screen.getByRole("button", { name: "Clear selection" }));
  expect(tools()).toBeNull();
});
