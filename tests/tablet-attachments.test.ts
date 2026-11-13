// @vitest-environment node
import { expect, it } from "vitest";
import { readingDocument } from "../src/tablet/attachments";
import { prepareAttachments } from "../src/tablet/importAttachments";
import { emptyData, sha256 } from "../src/tablet/model";
import { libraryFormat } from "../src/shared/library";
import { presentationFontStack } from "../src/shared/presentationFonts";
import { syncReceipt, syncTimeLabel } from "../src/shared/syncReceipt";
import type { TabletStorage } from "../src/tablet/storage";

it("opens renamed assets by their original format, with the same identity and bytes", async () => {
  const file = new File(["%PDF-1.7 fixture"], "Lecture.pdf"), blobs = new Map();
  const store = { putBlob: async (hash: string, bytes: Uint8Array) => { blobs.set(hash,bytes); } } as TabletStorage;
  const result = await prepareAttachments(store, emptyData(), [file]);
  result.data.assets[0].name = "课堂附件";
  const asset = result.assets[0], document = readingDocument(result.data, asset.id)!;
  expect(document.format).toBe("pdf"); expect(document.id).toBe(asset.id);
  expect(document.relativePath).toBe("assets/"+asset.id);
  expect(result.data.documents).toEqual([]);
  expect(blobs.has(document.sha256)).toBe(true);
  expect(libraryFormat({...asset,mime:"application/octet-stream"})).toBe("pdf");
});
it("reuses an existing imported original for a writing attachment", async () => {
  const file = new File(["%PDF-1.7 fixture"], "Lecture.pdf");
  const hash = await sha256(new Uint8Array(await file.arrayBuffer()));
  const data = emptyData(); data.documents.push({id:"import:"+hash+".pdf",sha256:hash,title:"Reading",relativePath:"Imports/reading.pdf",format:"pdf",size:file.size,source:"import",createdAt:new Date().toISOString()});
  const result = await prepareAttachments({putBlob:async()=>{}} as unknown as TabletStorage,data,[file,file]);
  expect(result.data.assets).toHaveLength(1); expect(result.assets[0].documentId).toBe(data.documents[0].id);
  expect(readingDocument(result.data,result.assets[0].id)).toEqual(data.documents[0]);
});
it("places the compatible Latin face before East Asian fallback without overriding the source font", () => {
  expect(presentationFontStack("Times New Roman","Microsoft YaHei","Roboto","serif")).toBe('"Times New Roman", "Tinos", "Microsoft YaHei", "Roboto", serif');
  expect(presentationFontStack("Arial","SimSun","Arial","sans-serif")).toContain('"SimSun", "Noto Serif SC Variable"');
});
it("accepts only an explicit successful receipt, not transient strings or malformed times", () => {
  expect(syncReceipt("Synced at 18:00")).toBeUndefined(); expect(syncReceipt({message:"Syncing",completedAt:"bad"})).toBeUndefined();
  expect(syncTimeLabel()).toBe("Not synced yet");
  expect(syncReceipt({message:"Synced",completedAt:"2026-11-13T08:12:00.000Z"})?.completedAt).toBe("2026-11-13T08:12:00.000Z");
});
