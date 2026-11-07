import { folderLocation, type LibraryImportRecord, type LibraryFolder } from "../shared/library";
import type { TabletData } from "./model";

export function validateFolderName(name: string) {
  if (!name || name !== name.trim() || name.length > 80 || /[<>:"/\\|?*\x00-\x1f]/.test(name) || /[. ]$/.test(name) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name))
    throw Error("请输入 Windows 和鸿蒙都可使用的文件夹名（最多 80 字符）");
}
export function validateFolders(data: TabletData) {
  const siblings = new Set<string>(), ids = new Set(data.folders.map(f => f.id));
  for (const f of data.folders) {
    validateFolderName(f.name);
    const path = folderLocation(data.folders, f.id), key = path.toLowerCase();
    if (!/^folder_[a-f0-9]{32}$/.test(f.id) || (f.parentId !== null && !ids.has(f.parentId)) || path === "Imports" || path.split("/").length > 8 || siblings.has(key))
      throw Error("文件夹层级或名称冲突，请检查 Library");
    siblings.add(key);
  }
  if (data.documents.some(d => d.folderId && !ids.has(d.folderId))) throw Error("找不到文档所属文件夹");
}
export function createLibraryFolder(folders: LibraryFolder[], parentId: string | null, name: string): LibraryFolder {
  name = name.trim();
  validateFolderName(name);
  if (parentId && !folders.some(f => f.id === parentId)) throw Error("上一级文件夹已不存在");
  if (folderLocation(folders, parentId).split("/").length >= 8) throw Error("目录层级过深");
  if (folders.some(f => f.parentId === parentId && f.name.toLowerCase() === name.toLowerCase())) throw Error("同级目录中已有同名文件夹");
  return { id: "folder_" + crypto.randomUUID().replace(/-/g, ""), parentId, name };
}
export function locateDocument(doc: LibraryImportRecord, folders: LibraryFolder[], folderId: string | null): LibraryImportRecord {
  const dir = folderLocation(folders, folderId);
  const path = (hash: string) => dir + "/" + hash + "." + doc.format;
  return { ...doc, folderId, relativePath: path(doc.sha256), versions: doc.versions?.map(v => ({ ...v, file: path(v.sha256) })), updatedAt: new Date().toISOString() };
}
export function moveDocument(data: TabletData, id: string, folderId: string | null): TabletData {
  const doc = data.documents.find(d => d.id === id);
  if (!doc || (folderId && !data.folders.some(f => f.id === folderId))) throw Error("文档或目标文件夹已不存在");
  if ((doc.folderId ?? null) === folderId) return data;
  if (data.documents.some(d => d.id !== id && (d.folderId ?? null) === folderId && d.title.toLowerCase() === doc.title.toLowerCase())) throw Error("目标文件夹已有同名文档");
  return { ...data, documents: data.documents.map(d => d === doc ? locateDocument(doc, data.folders, folderId) : d) };
}
