import { expect, type Page } from "@playwright/test";

export async function selectTheme(page: Page, theme: "Light" | "Dark") {
  const target = theme.toLowerCase();
  const root = page.locator("html");
  if (await root.getAttribute("data-theme") !== target) {
    await page.getByRole("button", { name: `Switch to ${target} theme`, exact: true }).click();
  }
  await expect(root).toHaveAttribute("data-theme", target);
}
