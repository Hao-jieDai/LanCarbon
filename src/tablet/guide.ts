import writing from "./guide/writing.md?raw";
import library from "./guide/library.md?raw";
import reading from "./guide/reading.md?raw";
import translation from "./guide/translation.md?raw";
import sync from "./guide/sync.md?raw";

export const guideTitle = "LanCarbon: From 0 to 1";
export const guideHome = "system/tablet-guide/home";
export const guideLanguages = [{ code: "en", label: "English" }, { code: "zh-CN", label: "中文" }] as const;

export interface GuidePage {
  key: string;
  title: string;
  content: string;
  language: string;
}

const home: GuidePage = {
  key: guideHome, title: guideTitle, language: "en",
  content: "# " + guideTitle + "\n\nOpen a chapter under **English** or **中文** in the Books sidebar. For recent changes, open **Notes → ReadMe**.\n\n" +
    "This guide is managed by LanCarbon. Please do not edit it. Each upgrade replaces it with the bundled edition. LanCarbon cannot recover or accept responsibility for changes lost through manual editing.\n\n" +
    "请在 Books 侧栏展开 **中文** 选择章节，近期更新见 **Notes → ReadMe**。本教程由 LanCarbon 管理，请勿自行编辑。升级时软件会自动同步并覆盖教程；因自行编辑造成的内容丢失，LanCarbon 不承担责任。"
};
const chapters = [["writing", writing], ["library", library], ["reading", reading], ["translation", translation], ["sync", sync]] as const;
export const guidePages = [home, ...guideLanguages.flatMap(({code}, index) => chapters.map(([slug, markdown]) => {
  const content = markdown.split(/^---\s*$/m)[index].trim();
  return { key: "system/tablet-guide/" + code + "/" + slug, language: code, title: content.split("\n", 1)[0].slice(2).trim(), content };
}))];
export const guideByKey = new Map(guidePages.map(page => [page.key, page]));
