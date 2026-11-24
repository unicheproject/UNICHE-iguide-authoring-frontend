import { expect, test } from "@playwright/test";
import { api, newProject } from "./support/api.ts";
import { expectNoAxeViolations } from "./support/a11y.ts";

/*
 * The Dashboard of `12` §3 (DECISIONS.md D-070): a Project without content shows the five-step guide with the first
 * open step highlighted; once content exists it shows the status card, the content counts linking to their lists, and
 * one translation bar per language. Each state passes axe, and the layout holds at 320 px without sideways scrolling.
 */
test("Dashboard: getting started, then status and content once a Place exists", async ({ page }) => {
  const project = await newProject("dashboard");

  await page.goto(`/projects/${project.id}`);
  const guide = page.getByRole("region", { name: "Get your visitor app started" });
  await expect(guide).toBeVisible();
  const current = guide.locator("[aria-current=step]");
  await expect(current).toContainText("Add a Place");
  await expect(current.getByRole("link", { name: "Add a place" })).toBeVisible();
  await expect(guide).toContainText("Not available yet");
  await expectNoAxeViolations(page, "Dashboard, empty Project");

  await api("POST", `/projects/${project.id}/places`, {
    title: "Δοκιμαστικός χώρος",
    slug: "e2e-dashboard-place",
    type: "SITE",
    parentPlaceId: null,
    environment: "OUTDOOR",
  });

  await page.reload();
  await expect(guide).toBeHidden();
  await expect(page.getByRole("region", { name: /Ready for visitors|blocking issues? to fix/ })).toBeVisible();
  const content = page.getByRole("region", { name: "Content" });
  await expect(content.getByRole("link", { name: /^1\s*Places$/ })).toBeVisible();
  await expect(content.getByRole("progressbar")).toHaveCount(2);
  await expectNoAxeViolations(page, "Dashboard with content");

  await content.getByRole("link", { name: /^1\s*Places$/ }).click();
  await expect(page).toHaveURL(new RegExp(`/projects/${project.id}/places$`));

  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(`/projects/${project.id}`);
  await expect(content).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
