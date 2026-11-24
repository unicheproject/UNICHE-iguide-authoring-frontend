import { expect, test } from "@playwright/test";
import { newProject } from "./support/api.ts";

/*
 * The workspace menu shows every entry without scrolling (DECISIONS.md D-083): its rows shrink with a short window,
 * down to a compact minimum, at laptop sizes and taller.
 */
let projectId = "";
test.beforeAll(async () => {
  projectId = (await newProject("navfits")).id;
});

for (const [width, height] of [[1920, 950], [1440, 900], [1366, 768], [1366, 650], [1024, 560]] as const) {
  test(`menu fits without scrolling at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto(`/projects/${projectId}`);
    const nav = page.getByRole("navigation", { name: "Primary" });
    await expect(nav.getByRole("link", { name: "Settings" })).toBeVisible();
    const fits = await nav.evaluate((n) => n.scrollHeight <= n.clientHeight + 1);
    expect(fits, "the menu needs no scrolling").toBe(true);
    await expect(nav.getByRole("link", { name: "Settings" })).toBeInViewport();
  });
}
