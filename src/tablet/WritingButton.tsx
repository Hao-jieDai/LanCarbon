const icons = {
  addBook: "M4 3h12v18H4V3Zm3 0v18m11-14h6m-3-3v6",
  move: "M3 6h6l2 2h9v4M3 6v13h9m3-4h7m-3-3 3 3-3 3",
  delete: "M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7",
  attachment: "m8 13 6-6a3 3 0 0 1 4 4l-8 8a5 5 0 0 1-7-7l9-9m-6 12 8-8",
  preview: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Zm13 0a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z",
  edit: "m14 5 5 5M4 20l5-1L21 7l-4-4L5 15l-1 5Z",
  exportPage: "M13 3H5v18h13v-6M9 15 20 4m-6 0h6v6",
  exportBook: "M4 3h8M4 3v17h15v-5M4 17h8M7 3v14m6-5 8-8m-5 0h5v5",
  highlight: "m4 15 9-11 6 5-9 11-6-5Zm-1 6 3-4m1-6 6 5",
  underline: "M6 3v7a6 6 0 0 0 12 0V3M4 21h16",
  comment: "M3 4h18v12H9l-6 5V4Z",
};
export function WritingButton({ icon, label, hint, disabled, onClick }: {
  icon: keyof typeof icons; label: string; hint?: string; disabled?: boolean; onClick(): void;
}) {
  return <button type="button" className="writing-action" aria-label={label} title={hint ?? label} disabled={disabled} onClick={onClick}>
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7">
      <path d={icons[icon]}/>
    </svg>
  </button>;
}
