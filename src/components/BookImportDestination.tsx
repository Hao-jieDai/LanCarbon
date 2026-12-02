import type { BookImportTarget } from "../shared/types";

export type ImportPlacement = BookImportTarget["placement"];

export function BookImportDestination({ bookTitle, pages, parentId, onParent, placement, onPlacement, disabled }: {
  bookTitle: string;
  pages: { id: string; path: string }[];
  parentId: string;
  onParent(id: string): void;
  placement: ImportPlacement;
  onPlacement(value: ImportPlacement): void;
  disabled: boolean;
}) {
  const parent = pages.find(page => page.id === parentId);
  return <>
    <label>Destination
      <select value={parentId} onChange={event => onParent(event.target.value)} disabled={disabled}
        title={bookTitle + " / " + (parent?.path ?? "Top level")}>
        <option value="">{bookTitle} / Top level</option>
        {parentId && !parent && <option value={parentId} disabled>Page unavailable — choose another destination</option>}
        {pages.map(page => <option key={page.id} value={page.id}>{bookTitle} / {page.path}</option>)}
      </select>
    </label>
    <label>Placement
      <select value={placement} onChange={event => onPlacement(event.target.value as ImportPlacement)} disabled={disabled}>
        <option value="append">Append to end</option>
        <option value="numbered">Insert by number</option>
      </select>
    </label>
  </>;
}
