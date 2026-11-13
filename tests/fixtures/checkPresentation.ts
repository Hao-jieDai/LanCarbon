import { expect, type Page } from "@playwright/test";

type ChartText = { text: string; x: number; y: number; font: string };
type ChartCanvas = HTMLCanvasElement & { chartText?: ChartText[] };
export async function recordChartText(page: Page) {
  await page.evaluate(() => {
    const original = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function(text, x, y, maxWidth) {
      const canvas = this.canvas as ChartCanvas;
      (canvas.chartText ??= []).push({ text, x, y, font: this.font });
      original.call(this, text, x, y, maxWidth);
    };
  });
}

export async function checkChartProperties(page: Page) {
  for (const slide of [1, 2]) {
    const canvas = page.getByRole("img", { name: new RegExp("Slide " + slide + "$") });
    await expect(canvas).toBeVisible();
    const result = await canvas.evaluate(element => {
      const c = element as ChartCanvas, ctx = c.getContext("2d")!, scale = c.width / 10;
      const pixels = ctx.getImageData(0, 0, c.width, c.height).data;
      let greenInk = 0;
      for (let i = 0; i < pixels.length; i += 4) if (pixels[i] < 80 && pixels[i+1] > 100 && pixels[i+1] < 190 && pixels[i+2] < 80) greenInk++;
      return { calls: (c.chartText ?? []).map(t => ({ ...t, x: t.x / scale, y: t.y / scale })), greenInk };
    });
    const text = result.calls.map(t => t.text);
    expect(result.greenInk).toBeGreaterThan(100); // painted glyphs, not just attempted draw calls
    if (slide === 1) {
      expect(text).toEqual(expect.arrayContaining(["90", "67.5", "22.5", "34.13", "19.75", "42.50"]));
      expect(text).not.toContain("Survey");
      const label = result.calls.find(t => t.text === "34.13")!;
      expect(label.font).toContain('"Times New Roman"');
      expect(label.x).toBeCloseTo(1 + 8 * .2 + 8 * .7 / 6, 2);
      expect(label.y).toBeCloseTo(.5 + 5 * .1 + 5 * .7 * (1 - 34.125 / 90) - 16 / 72 * .35, 2);
      await page.getByRole("button", { name: "Next slide" }).click();
    } else {
      expect(text).toEqual(expect.arrayContaining(["-50%", "0%", "50%", "100%", "-20.0%", "35.0%", "60.0%", "Rate"]));
      const negative = result.calls.find(t => t.text === "-20.0%")!, positive = result.calls.find(t => t.text === "35.0%")!;
      expect(negative.y).toBeGreaterThan(positive.y);
    }
  }
}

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

// Two otherwise identical pages exercise preset and custom geometry text.
// Ink below the original frame detects actual glyph clipping, not just a
// successful load or a text draw call that the canvas subsequently clips away.
export async function checkTextOverflow(page: Page) {
  for (const slide of [1, 2]) {
    const canvas = page.getByRole("img", { name: new RegExp("Slide " + slide + "$") });
    await expect(canvas).toBeVisible();
    const regions = await canvas.evaluate(element => {
      const canvas = element as HTMLCanvasElement;
      const ctx = canvas.getContext("2d")!;
      const scale = canvas.width / 10; // fixture width in inches
      function ink(x: number, y: number, width: number, height: number) {
        const data = ctx.getImageData(Math.floor(x * scale), Math.floor(y * scale),
          Math.floor(width * scale), Math.floor(height * scale)).data;
        let pixels = 0;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i] < 180 && data[i + 1] < 180) pixels++;
        }
        return pixels;
      }
      return {
        automatic: ink(.7, 1.13, 4, 1.1),
        explicitVerticalClip: ink(5.3, 1.13, 4, 1.1),
        noAutofit: ink(.7, 3.43, 4, .7),
        horizontalOnly: ink(5.3, 3.43, 4, .7),
        outsideHorizontal: ink(9.33, 3.43, .6, .7)
      };
    });
    expect(regions.automatic).toBeGreaterThan(100);
    expect(regions.noAutofit).toBeGreaterThan(100);
    expect(regions.horizontalOnly).toBeGreaterThan(100);
    expect(regions.explicitVerticalClip).toBe(0);
    expect(regions.outsideHorizontal).toBe(0);
    if (slide === 1) await page.getByRole("button", { name: "Next slide" }).click();
  }
}

// Nonidentity and nested/flipped group transforms must position every child
// type consistently and restore the canvas before painting the next sibling.
export async function checkGroupedPresentation(page: Page) {
  const canvas = page.getByRole("img", { name: /Slide 1$/ });
  await expect(canvas).toBeVisible();
  const result = await canvas.evaluate(element => {
    const canvas = element as HTMLCanvasElement, ctx = canvas.getContext("2d")!;
    const scale = canvas.width / 10;
    const pixel = (x: number, y: number) => Array.from(ctx.getImageData(Math.floor(x * scale), Math.floor(y * scale), 1, 1).data).slice(0, 3);
    const text = ctx.getImageData(4 * scale, 2.2 * scale, 1.5 * scale, .6 * scale).data;
    let ink = 0;
    for (let i = 0; i < text.length; i += 4) if (Math.max(text[i], text[i+1], text[i+2]) < 100) ink++;
    return { shape: pixel(2, 1.5), picture: pixel(4, 1.5), nested: pixel(7.5, 1.5),
      reflected: pixel(6.5, 1.5), chart: pixel(3.5, 4.5), sibling: pixel(.2, .2), connector: pixel(4, 5.2), ink };
  });
  expect(result.shape).toEqual([220, 20, 40]);
  expect(result.picture).toEqual([21, 222, 114]);
  expect(result.nested).toEqual([0, 180, 220]);
  expect(result.reflected).toEqual([255, 255, 255]);
  expect(result.chart).toEqual([140, 20, 190]);
  expect(result.sibling).toEqual([30, 80, 220]);
  expect(result.connector).toEqual([187, 34, 68]);
  expect(result.ink).toBeGreaterThan(100);
}
