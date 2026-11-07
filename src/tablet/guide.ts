import home from "./guide/home.md?raw";
import writing from "./guide/writing.md?raw";
import library from "./guide/library.md?raw";
import reading from "./guide/reading.md?raw";
import translation from "./guide/translation.md?raw";
import sync from "./guide/sync.md?raw";

function guidePage(slug: string, markdown: string) {
  const [english, chinese] = markdown.trim().split(/^---\s*$/m);
  return {
    key: "system/tablet-guide/" + slug,
    title: english.split("\n", 1)[0].slice(2).trim(),
    english: english.trim(),
    chinese: chinese.trim(),
  };
}

const homePage = guidePage("home", home);
export const guideHome = homePage.key;
export const guideTitle = homePage.title;
export const guideChapters = [
  guidePage("writing", writing),
  guidePage("library", library),
  guidePage("reading", reading),
  guidePage("translation", translation),
  guidePage("sync", sync),
];
export type GuidePage = ReturnType<typeof guidePage>;
export const guidePages = [homePage, ...guideChapters];
export const guideByKey = new Map(guidePages.map(page => [page.key, page]));
