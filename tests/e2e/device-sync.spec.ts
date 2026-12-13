import { _electron as electron, expect, test } from "@playwright/test";
import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";
import { createNote } from "../../src/shared/notes";

test("pair through the sidebar and sync from either packaged window",async()=>{
  const temp=await fs.mkdtemp(path.join(os.tmpdir(),"lan-device-ui-"));
  const launch=async(label:string,seed=true)=>{
    const root=path.join(temp,label);await fs.mkdir(path.join(root,"Data"),{recursive:true});
    if(seed)await fs.writeFile(path.join(root,"Data","notes.json"),JSON.stringify({version:2,notes:[createNote({id:label,title:label,content:label+" original"})],books:[]}));
    const executablePath=process.env.E2E_EXECUTABLE;
    return electron.launch({...(executablePath?{executablePath}:{}),args:["--in-process-gpu","--disable-gpu","--no-sandbox",...(executablePath?[]:[path.resolve(".")])],env:{...process.env,LANCARBON_ROOT:root,E2E_USER_DATA_DIR:""}});
  };
  const a=await launch("Laptop");let b:typeof a|undefined;
  try{
    b=await launch("Tablet");const home=await a.firstWindow(), tablet=await b.firstWindow();
    for(const page of [home,tablet])await page.getByRole("button",{name:"Devices",exact:true}).click();
    await home.getByRole("button",{name:"Create invitation"}).click();
    const field=home.getByRole("textbox",{name:/Invitation for /}).first();await expect(field).toBeVisible();
    const invite=(await field.inputValue()).replace(/^LC1:[^:]+:/,"LC1:127.0.0.1:");
    await tablet.getByLabel("Invitation from the computer").fill(invite);
    await tablet.getByRole("button",{name:"Pair with computer"}).click();
    await expect(home.getByRole("dialog",{name:"Device sync"}).getByText("Connected",{exact:true})).toBeVisible();
    for(const page of [home,tablet])await page.getByRole("dialog",{name:"Device sync"}).getByRole("button",{name:"Close",exact:true}).click();
    await tablet.getByRole("button",{name:"Sync",exact:true}).click();
    const syncControl = home.getByRole("button", { name: "Sync", exact: true });
    await expect(syncControl).toHaveAttribute("data-activity", "done");
    const read=async(label:string)=>JSON.parse(await fs.readFile(path.join(temp,label,"Data","notes.json"),"utf8"));
    for(const label of ["Laptop","Tablet"])await expect.poll(async()=>(await read(label)).notes.filter((n:{id:string})=>["Laptop","Tablet"].includes(n.id)).length).toBe(2);
    for(const page of [home,tablet])await expect(page.getByLabel("Device sync status")).toContainText("Synced at");
    const receiptFor = async (side: string) => {
      const receipts = JSON.parse(await fs.readFile(path.join(temp,side,"Config","sync-history-windows.json"),"utf8"));
      return receipts[path.join(temp,side,"Data")] as string;
    };
    const firstTime = await receiptFor("Tablet");
    expect(await receiptFor("Laptop")).toBe(firstTime);
    await expect(syncControl).not.toHaveAttribute("data-activity", "done");
    await tablet.getByRole("button",{name:/Laptop/}).first().click();
    const editor=tablet.locator(".cm-content[contenteditable=true]").first();
    await editor.click();await editor.press("Control+End");await editor.press("End");await editor.press("A");
    await home.getByRole("button",{name:"Sync",exact:true}).click();
    await expect(tablet.locator(".sync-control .activity-done")).toBeVisible();
    await expect.poll(async()=>(await read("Laptop")).notes.find((n:{id:string})=>n.id==="Laptop").content).toMatch(/a$/i);
    // Writes precede the receipt. Verify the second sync actually finished before testing persistence.
    await expect.poll(async () => Date.parse(await receiptFor("Tablet"))).toBeGreaterThan(Date.parse(firstTime));
    await expect.poll(() => receiptFor("Laptop")).toBe(await receiptFor("Tablet"));
    const receipt=JSON.parse(await fs.readFile(path.join(temp,"Tablet","Config","sync-history-windows.json"),"utf8"));
    await b.close();b=await launch("Tablet",false);const reopened=await b.firstWindow();
    await expect(reopened.getByLabel("Device sync status")).toContainText("Synced at");
    await expect(reopened.locator(".sync-control .activity-done")).toHaveCount(0);
    expect(JSON.parse(await fs.readFile(path.join(temp,"Tablet","Config","sync-history-windows.json"),"utf8"))).toEqual(receipt);
    await reopened.getByRole("button",{name:"Devices",exact:true}).click();
    await expect(reopened.getByRole("dialog",{name:"Device sync"}).getByText("Connected",{exact:true})).toBeVisible({timeout:15000});
    expect((await read("Tablet")).notes.find((n:{id:string})=>n.id==="Laptop").content).toMatch(/a$/i);
  }finally{await b?.close();await a.close();await fs.rm(temp,{force:true,recursive:true});}
});
