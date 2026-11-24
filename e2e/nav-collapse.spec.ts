import { expect, test } from "@playwright/test";
import { newProject } from "./support/api.ts";
import { expectNoAxeViolations } from "./support/a11y.ts";

/*
 * The workspace menu folds by group (DECISIONS.md D-084, D-085): a group heading folds its entries, the group of the
 * current page reopens, and the folded groups survive a reload. The folded state passes axe.
 */
test("menu groups fold and stay folded", async ({ page }) => {
  const { id } = await newProject("navcollapse");
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.goto(`/projects/${id}/places`);
  const nav = page.getByRole("navigation", { name: "Primary" });

  const visitorApp = nav.getByRole("button", { name: /Visitor app/i });
  await expect(visitorApp).toHaveAttribute("aria-expanded", "true");
  await visitorApp.click();
  await expect(visitorApp).toHaveAttribute("aria-expanded", "false");
  await expect(nav.getByRole("link", { name: "Overview" })).toBeHidden();
  await expectNoAxeViolations(page, "menu with a folded group");

  await page.reload();
  await expect(nav.getByRole("button", { name: /Visitor app/i })).toHaveAttribute("aria-expanded", "false");
  // The group of the current page (Places) is open.
  await expect(nav.getByRole("button", { name: /^Content/i })).toHaveAttribute("aria-expanded", "true");
});
