import { expect, test } from "@playwright/test";
import { newProject } from "./support/api.ts";
import { expectNoAxeViolations } from "./support/a11y.ts";

/*
 * Project → Settings (DECISIONS.md D-072): reached from the menu under "Project"; the name and the short summary are
 * saved together, the new name shows in the header switcher at once, the summary shows on the Dashboard, and the
 * summary counter counts down from 300. The page passes axe.
 */
test("Settings: rename the Project and give it a short summary", async ({ page }) => {
  const project = await newProject("settings");
  const renamed = `${project.name} renamed`;

  await page.goto(`/projects/${project.id}`);
  await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Settings" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  await expectNoAxeViolations(page, "Project settings");

  const save = page.getByRole("button", { name: "Save changes" });
  await expect(save).toBeDisabled();
  await page.getByLabel("Project name").fill(renamed);
  await page.getByLabel(/Short summary/).fill("A guide to the collection.");
  await expect(page.getByText(/^\s*274 left\s*$/)).toBeVisible();
  await save.click();

  await expect(page.getByText("Settings saved")).toBeVisible();
  await expect(save).toBeDisabled();
  await expect(page.getByRole("banner").getByText(renamed)).toBeVisible();

  await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Dashboard" }).click();
  await expect(page.getByText("A guide to the collection.")).toBeVisible();
});
