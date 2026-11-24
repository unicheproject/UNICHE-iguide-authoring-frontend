import { expect, test } from "@playwright/test";
import { api, newProject } from "./support/api.ts";
import { expectNoAxeViolations } from "./support/a11y.ts";

/*
 * Deleting a Project from Project → Settings (DECISIONS.md D-069, D-072): the card and its dialog pass axe, the dialog works from
 * the keyboard (`14` §4), the delete button stays off until the exact name is typed, and a confirmed delete lands on
 * the picker with the Project gone from the backend too.
 */
test("Settings: a manager deletes the Project after typing its name", async ({ page }) => {
  const project = await newProject("delete");

  await page.goto(`/projects/${project.id}/settings`);
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  const card = page.getByRole("region", { name: "Delete project" });
  await expect(card).toBeVisible();
  await expectNoAxeViolations(page, "Settings with the delete card");

  const open = card.getByRole("button", { name: /^Delete project/ });
  await open.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Delete this project?" });
  await expect(dialog).toBeVisible();
  await expect.poll(() => dialog.evaluate((d) => d.contains(d.ownerDocument.activeElement))).toBe(true);
  await expectNoAxeViolations(page, "delete project dialog");

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();

  await open.click();
  const confirm = dialog.getByRole("button", { name: "Delete project" });
  const field = dialog.getByLabel("Type the project name to confirm");
  await expect(confirm).toBeDisabled();
  await field.fill(project.name.slice(0, -1));
  await expect(confirm).toBeDisabled();
  await field.fill(project.name);
  await expect(confirm).toBeEnabled();
  await confirm.click();

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText("Project deleted")).toBeVisible();
  await expect(page.getByText(project.name, { exact: true })).toHaveCount(0);
  await api("GET", `/projects/${project.id}`, undefined, 404);
});
