const paths = {
  sparkles: "m10 3 1.8 5.2L17 10l-5.2 1.8L10 17l-1.8-5.2L3 10l5.2-1.8z M19 13l.9 2.6 2.6.9-2.6.9L19 20l-.9-2.6-2.6-.9 2.6-.9z",
  build: "m12 3 9 5-9 5-9-5z M3 12l9 5 9-5 M3 16l9 5 9-5",
  publish: "M12 16V3m-5 5 5-5 5 5 M4 14v6h16v-6",
  return: "m9 5-5 5 5 5 M4 10h10a5 5 0 0 1 0 10",
  properties: "M4 7h8m4 0h4 M4 17h2m4 0h10 M12 4v6 M7 14v6",
  image: "M3 4h18v16H3z M3 16l5-5 4 4 3-3 6 6 M15 9h.01",
  citation: "M5 7h5v6H7c0 2-1 3-3 4 M14 7h5v6h-3c0 2-1 3-3 4",
  note: "M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6m-6 4h5",
  book: "M12 5.5C9 3.7 5 3.7 2.5 4.6v14.7c3-1 6.5-.8 9.5 1.1 3-1.9 6.5-2.1 9.5-1.1V4.6c-2.5-.9-6.5-.9-9.5.9Zm0 0v15",
  move: "M4 7h5l2 3h9v9H4z M13 5h7m-3-3 3 3-3 3",
  rename: "m5 15 10-10 4 4L9 19l-5 1z M13 7l4 4",
  workshop: "m8 3 8 0m-6 0v6l-6 10a1.4 1.4 0 0 0 1.2 2h13.6a1.4 1.4 0 0 0 1.2-2L14 9V3M8 15h8",
  library: "M3 4h4v16H3z M10 4h3v16h-3z M15 5l3-.7 3.6 15-3 .7z",
  sync: "M20 10a8 8 0 0 0-14-4l-2 2m0-5v5h5m-5 6a8 8 0 0 0 14 4l2-2m0 5v-5h-5",
  down: "m6 9 6 6 6-6",
  settings: "m9 3 1-2h4l1 2 2 1h3l2 4-2 2v3l2 2-2 4h-3l-2 1-1 2h-4l-1-2-2-1H4l-2-4 2-2v-3L2 8l2-4h3Z M16 11a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  folder: "M3 5h7l2 3h9v12H3z",
  sun: "M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm-4-9v2m0 14v2M3 12h2m14 0h2M5.7 5.7l1.4 1.4m9.8 9.8 1.4 1.4m-12.6 0 1.4-1.4m9.8-9.8 1.4-1.4",
  moon: "M20 15.5A8.8 8.8 0 0 1 8.5 4 8.8 8.8 0 1 0 20 15.5Z",
  download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  addPage: "M13 3H5v18h8m0-18v5h5l-5-5Zm5 5v3m0 2v8m-4-4h8",
  pin: "m8 3 9 6-2 1-2 4-1 4-3-2-4 5 3-6-4-2 4-2 2-4z",
  plus: "M12 5v14M5 12h14",
  section: "M4 4h13.5A2.5 2.5 0 0 1 20 6.5V20H6a2 2 0 0 1-2-2V4Zm0 12h16M8 4v12",
  home: "m3 11 9-8 9 8m-15-2v12h12V9M10 21v-6h4v6",
  run: "m7 4 13 8-13 8z",
  templates: "M3 4h18v16H3z M3 10h18 M10 10v10",
  outputs: "M4 6h16v14H4z M7 3h10m-9 7h8",
  chat: "M3 4h18v13H9l-6 4z",
  usage: "M4 3v17h17M8 16v-4m5 4V8m5 8v-6",
  translate: "M3 5h12M9 3v2m3 0c-.6 5-4 9-9 11m2-8c1.2 3 3.8 5.5 7 7m1 6 4.5-11L22 21m-7.5-4h6",
  clip: "m9 14 6.5-6.5a2.2 2.2 0 0 1 3.1 3.1L10 19a4.2 4.2 0 1 1-6-6l9-9a3.3 3.3 0 0 1 4.7 0",
  keyboard: "M2 6h20v13H2z M5 10h1m3 0h1m3 0h1m3 0h1M6 15h2m3 0h6"
};
export type WorkspaceGlyph = keyof typeof paths;
export function WorkspaceIcon({ name }: { name: WorkspaceGlyph }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>;
}
