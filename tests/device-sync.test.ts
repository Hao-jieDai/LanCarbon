import { afterEach, expect, it } from "vitest";
import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";
import net from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { DeviceSyncPeer } from "../electron/device-sync-peer";
import { snapshot, mergeData, hashes, recoverSync } from "../electron/device-sync-data";
import { NotesStore } from "../electron/storage";
import { AssetStore } from "../electron/assets";
import { LibraryStore } from "../electron/library";
import { AnnotationStore } from "../electron/annotations";
import { createBook } from "../src/shared/books";
import { createNote } from "../src/shared/notes";
import { digest } from "../electron/resource-files";

const cleanup: (()=>Promise<void>)[]=[];
afterEach(async()=>{for(const fn of cleanup.splice(0).reverse())await fn();});
async function machine(port:number){
  const root=await fs.mkdtemp(path.join(os.tmpdir(),"lc-device-test-"));
  const roots={data:path.join(root,"Data"),library:path.join(root,"Library"),systemAssets:new Set<string>()};
  const store=new NotesStore(roots.data);const assets=new AssetStore(roots.data,path.join(roots.library,"assets"));const library=new LibraryStore(roots.data,roots.library,assets);
  await fs.mkdir(path.join(roots.library,"Imports"),{recursive:true});
  const peer=new DeviceSyncPeer(root,{location:()=>({roots,store}),flush:async()=>{},settle:async()=>{const scan=await library.synchronize();if(scan.errors.length)throw Error(scan.errors.join(" "));},finished:()=>{},encrypt:async s=>Buffer.from(s),decrypt:async b=>b.toString()},port);
  cleanup.push(async()=>{peer.close();await delay(60);await fs.rm(root,{recursive:true,force:true});});
  return {roots,root,peer,library,assets,store,read:async()=>(await snapshot(roots,store)).data};
}
async function port(){
  const s=net.createServer();await new Promise<void>(r=>s.listen(0,"127.0.0.1",r));const port=(s.address() as net.AddressInfo).port;await new Promise<void>(r=>s.close(()=>r()));return port;
}
async function waitFor(check:()=>boolean){for(let i=0;i<300;i++){if(check())return;await delay(40);}throw Error("Device state timeout.");}
it("pairs two authenticated peers, merges Books, files, annotations, conflicts, deletion and offline changes",async()=>{
  const p=await port(),a=await machine(p),b=await machine(p);
  const book=createBook("Seminar");const note=createNote({title:"Class",content:"v1"});
  await a.store.saveWorkspace({version:2,notes:[book.homeNote],books:[book.book]});
  await b.store.saveWorkspace({version:2,notes:[note],books:[]});
  const pdf=Buffer.concat([Buffer.from("%PDF-1.4\n"),Buffer.alloc(700000,32)]);
  const file=path.join(a.root,"Paper.pdf");await fs.writeFile(file,pdf);
  const folder=await a.library.createFolder("Class papers",null);
  const imported=(await a.library.importFiles([file],folder.id)).items[0];
  const asset=await a.assets.importBytes("slides.txt",Buffer.from("original attachment"),false);
  await a.peer.host();
  const invite=a.peer.status().invites[0].replace(/^LC1:[^:]+:/,"LC1:127.0.0.1:");
  await b.peer.join(invite);await waitFor(()=>b.peer.status().connected && a.peer.status().connected);
  await a.peer.sync();
  expect((await b.read()).books[0].id).toBe(book.book.id);expect((await b.assets.read(asset.id)).bytes.toString()).toBe("original attachment");
  const id=imported.entry.id;
  expect((await b.library.read(id)).bytes.equals(pdf)).toBe(true);
  const mtime=(await fs.stat(await a.library.filePath(id))).mtimeMs;
  const annotations=new AnnotationStore(b.roots.data,b.library);
  await annotations.save(id,{kind:"highlight",color:"pink",quote:"word",comment:"",fingerprint:digest(pdf),anchor:{kind:"pdf",rects:[{page:2,x:.1,y:.1,width:.2,height:.1}]}});
  const edit=async(m:typeof a,content:string)=>{const w=(await m.store.loadWorkspace()).workspace;await m.store.saveWorkspace({...w,notes:w.notes.map(n=>n.id===note.id?{...n,content}:n)});};
  await edit(a,"host text");await edit(b,"tablet text");
  await b.peer.sync();await waitFor(()=>!a.peer.status().busy && a.peer.status().message.includes("conflict"));
  expect((await a.read()).annotations[0].quote).toBe("word");expect((await fs.stat(await a.library.filePath(id))).mtimeMs).toBe(mtime);
  expect((await b.read()).notes.map(n=>n.content)).toEqual(expect.arrayContaining(["host text","tablet text"]));
  await a.peer.sync();expect((await a.read()).notes).toHaveLength(3);
  const w=(await b.store.loadWorkspace()).workspace;await b.store.saveWorkspace({...w,notes:w.notes.filter(n=>!n.id.startsWith("sync-conflict-"))});
  await a.peer.sync();expect((await a.read()).notes).toHaveLength(2);
  await b.peer.forget();await waitFor(()=>!a.peer.status().connected);
  await expect(a.peer.sync()).rejects.toThrow(/offline/);await edit(a,"changed offline");
  await b.peer.join(invite);await waitFor(()=>a.peer.status().connected);
  await a.peer.sync();expect((await b.read()).notes.find(n=>n.id===note.id)?.content).toBe("changed offline");
  await a.library.renameFolder(folder.id,"Renamed");await a.peer.sync();
  expect(await fs.readFile(await b.library.filePath(id))).toEqual(pdf);
  expect((await b.library.folders()).map(f=>f.name)).toEqual(["Renamed"]);
},45000);
it("removes only abandoned owned attachment staging on the next sync", async () => {
  const listenPort = await port();
  const host = await machine(listenPort), guest = await machine(listenPort);
  const staging = path.join(host.roots.data, "DeviceSync");
  await fs.mkdir(staging, { recursive: true });
  const digestName = "a".repeat(64);
  const makeStage = async (pid: string, file: string) => {
    const dir = await fs.mkdtemp(path.join(staging, "incoming-"));
    await fs.writeFile(path.join(dir, "owner.pid"), pid);
    await fs.writeFile(path.join(dir, file), "partial");
    return dir;
  };
  const dead = "2147483646";
  const abandoned = await makeStage(dead, digestName);
  const live = await makeStage(String(process.pid), digestName);
  const unrelated = await makeStage(dead, "personal.txt");
  await host.peer.host();
  const invite = host.peer.status().invites[0].replace(/^LC1:[^:]+:/, "LC1:127.0.0.1:");
  await guest.peer.join(invite);
  await waitFor(() => host.peer.status().connected && guest.peer.status().connected);
  await host.peer.sync();
  await expect(fs.stat(abandoned)).rejects.toMatchObject({ code: "ENOENT" });
  expect(await fs.readFile(path.join(live, digestName), "utf8")).toBe("partial");
  expect(await fs.readFile(path.join(unrelated, "personal.txt"), "utf8")).toBe("partial");
}, 30000);

it("keeps a note edited on one side when deleted on the other",async()=>{
  const m=await machine(await port());const n=createNote({title:"Keep",content:"original"});await m.store.saveWorkspace({version:2,notes:[n],books:[]});const first=await m.read();
  const plan=mergeData({...first,notes:[]},{...first,notes:[{...n,content:"edited"}]},hashes(first));
  expect(plan.result.notes[0].content).toBe("edited");expect(plan.conflicts).toEqual(["Keep"]);
});
it("restores the local pre-sync files after an interrupted commit",async()=>{
  const m=await machine(await port());await m.store.saveWorkspace({version:2,notes:[createNote({title:"protected"})],books:[]});
  const dir=path.join(m.roots.data,"DeviceSync");await fs.mkdir(dir);await fs.copyFile(path.join(m.roots.data,"notes.json"),path.join(dir,"old"));
  await fs.writeFile(path.join(dir,"pending.json"),JSON.stringify({undo:[{root:"data",name:"notes.json",backup:"old"}],created:[],removed:[]}));
  await fs.writeFile(path.join(m.roots.data,"notes.json"),"partial");
  await recoverSync(m.roots);expect((await m.store.loadWorkspace()).workspace.notes[0].title).toBe("protected");
});

it("recovers from a real disconnect during an attachment, then sends only metadata for a new annotation",async()=>{
  const p=await port(), relayPort=await port(), a=await machine(p), b=await machine(relayPort);
  const file=path.join(a.root,"lecture.pdf"), bytes=Buffer.concat([Buffer.from("%PDF-1.4\n"),Buffer.alloc(2*1024*1024,66)]);
  await fs.writeFile(file,bytes);const item=(await a.library.importFiles([file])).items[0];
  const remoteNote=createNote({title:"Tablet-only"});
  await b.store.saveWorkspace({version:2,notes:[remoteNote],books:[]});
  await a.store.saveWorkspace({version:2,notes:[createNote({title:"On the computer"})],books:[]});
  let sent=0, cut=true;
  const relay=net.createServer(client=>{
    const host=net.connect(p,"127.0.0.1");host.on("error",()=>client.destroy());client.on("error",()=>host.destroy());
    client.pipe(host);host.on("data",buf=>{
      sent+=buf.length;
      if(cut && sent>128*1024){cut=false;host.destroy();client.destroy();return;}client.write(buf);
    });
    host.on("close",()=>client.destroy());client.on("close",()=>host.destroy());
  });
  await new Promise<void>(r=>relay.listen(relayPort,"127.0.0.1",r));cleanup.push(async()=>{relay.close();});
  await a.peer.host();const invite=a.peer.status().invites[0].replace(/^LC1:[^:]+:\d+:/,"LC1:127.0.0.1:"+relayPort+":");
  await b.peer.join(invite);await waitFor(()=>a.peer.status().connected);
  await expect(a.peer.sync()).rejects.toThrow();
  expect((await b.read()).notes.map(n=>n.title)).toEqual(["Tablet-only"]);expect((await b.read()).documents).toHaveLength(0);
  await waitFor(()=>a.peer.status().connected&&!b.peer.status().busy);
  await a.peer.sync();expect((await b.library.read(item.entry.id)).bytes.equals(bytes)).toBe(true);
  await new AnnotationStore(b.roots.data,b.library).save(item.entry.id,{kind:"highlight",color:"pink",quote:"new",comment:"",fingerprint:digest(bytes),anchor:{kind:"pdf",rects:[{page:1,x:0,y:0,width:.1,height:.1}]}});
  sent=0;await a.peer.sync();expect(sent).toBeLessThan(100000);
  expect((await a.read()).annotations[0].quote).toBe("new");
},45000);
