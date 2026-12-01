import { useRef, useState } from "react";
import type { MarkdownImportIssue, OperationResult, WorkspaceFile } from "../shared/types";

interface Props {
  flush(): Promise<OperationResult>;
  onImported(workspace: WorkspaceFile, ids: string[]): void;
  notify(message: string): void;
}

interface Report {
  message: string;
  issues: MarkdownImportIssue[];
}

export function MarkdownNoteImport({ flush, onImported, notify }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [report, setReport] = useState<Report | null>(null);
  const pickFiles = window.notesDesktop?.importMarkdownNotes;
  if (!pickFiles) return null;

  async function chooseFiles() {
    const panel = dialog.current;
    if (!panel || panel.open || !pickFiles) return;
    setReport(null);
    // A modal also prevents stale editor saves and tells device sync to wait.
    panel.showModal();
    try {
      const saved = await flush();
      if (!saved.ok) throw Error(saved.error);
      const result = await pickFiles();
      if (!result.ok) throw Error(result.error);
      if (result.canceled) { panel.close(); return; }

      const count = result.importedNoteIds.length;
      if (result.workspace && count) onImported(result.workspace, result.importedNoteIds);
      const message = `Imported ${count} ${count === 1 ? "Note" : "Notes"}.`;
      if (result.issues.length) {
        setReport({ message, issues: result.issues });
      } else {
        panel.close();
        notify(message);
      }
    } catch (error) {
      setReport({ message: error instanceof Error ? error.message : String(error), issues: [] });
    }
  }

  return <>
    <button type="button" className="import-markdown" title="Import Markdown…" aria-label="Import Markdown…" onClick={() => void chooseFiles()}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v11m-4-4 4 4 4-4M4 15v5h16v-5" /></svg>
    </button>
    <dialog ref={dialog} className="markdown-import-dialog" aria-label="Markdown import"
      onKeyDown={event => event.stopPropagation()} onCancel={event => { if (!report) event.preventDefault(); }}>
      <h2>Markdown import</h2>
      <p role="status">{report?.message ?? "Importing Markdown files…"}</p>
      {!!report?.issues.length && <ul>{report.issues.map((issue, index) =>
        <li key={index}><strong>{issue.fileName}</strong> — {issue.message}</li>)}</ul>}
      {report && <button type="button" onClick={() => dialog.current?.close()}>Close</button>}
    </dialog>
  </>;
}
