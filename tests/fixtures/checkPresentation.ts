import { expect, type Page } from "@playwright/test";

// The fixture contains embedded green/yellow images, white text and different backgrounds.
export async function checkPresentation(page: Page) {
  async function colors(slide: number) {
    const canvas = page.getByRole("img", { name: new RegExp("Slide " + slide + "$") });
    await expect(canvas).toBeVisible();
    return canvas.evaluate(element => {
      const c = element as HTMLCanvasElement, ctx = c.getContext("2d")!;
      const pixel = (x: number, y: number) => Array.from(ctx.getImageData(Math.floor(c.width*x), Math.floor(c.height*y), 1, 1).data).slice(0, 3);
      const text = ctx.getImageData(0, 0, c.width, Math.floor(c.height * .35)).data;
      let lightPixels = 0;
      for (let i = 0; i < text.length; i += 4) if (Math.min(text[i],text[i+1],text[i+2]) > 220) lightPixels++;
      return { image: pixel(.5,.48), background: pixel(.92,.92), lightPixels };
    });
  }
  const first = await colors(1);
  expect(first.image).toEqual([21,222,114]);
  expect(first.background).toEqual([34,68,102]);
  expect(first.lightPixels).toBeGreaterThan(50);
  await page.getByRole("button", {name:"Next slide"}).click();
  const second = await colors(2);
  expect(second.image).toEqual([255,204,0]);
  expect(second.background).toEqual([102,51,34]);
  await expect(page.getByRole("button", {name:"Next slide"})).toBeDisabled();
}
