import { expect, test } from "@playwright/test";
import { expectNoAxeViolations } from "./support/a11y.ts";

/*
 * Create a Project as a step bar (`12` §4, DECISIONS.md D-071): one step on screen at a time, the bar marks the
 * current step, focus moves to each new step's heading, Back returns to the previous step, and step 1 can still be
 * edited once the Catalogue holds the Project (D-074). Each step passes axe.
 */
test("Create a Project: step bar forward, back, and initialize", async ({ page }) => {
  const run = `${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
  const name = `E2E stepper ${run}`;

  await page.goto("/projects/new");
  const steps = page.getByRole("navigation", { name: "Steps" });
  await expect(steps.locator("[aria-current=step]")).toContainText("Create the Project");
  await expect(steps.getByRole("button", { name: /Template and style/ })).toBeDisabled();
  await expectNoAxeViolations(page, "Create a Project, step 1");

  await page.getByLabel("Project name").fill(name);
  // The slug is made from the name, lowercase, and never a field of its own (D-073).
  await expect(page.getByRole("textbox", { name: /slug/i })).toHaveCount(0);
  await expect(page.locator("#project-slug")).toContainText(`e2e-stepper-${run}`);
  await page.getByLabel(/Short summary/).fill("A test guide to the gallery.");
  await expect(page.getByText(/^\s*272 left\s*$/)).toBeVisible();
  await page.getByRole("button", { name: /Create Project/ }).click();

  const step2 = page.getByRole("heading", { level: 2, name: "Pick a Template and a style" });
  await expect(step2).toBeFocused();
  await expect(steps.locator("[aria-current=step]")).toContainText("Template and style");
  await expect(steps.getByRole("button", { name: /Languages and surfaces/ })).toBeDisabled();
  await expectNoAxeViolations(page, "Create a Project, step 2");

  await page.getByRole("button", { name: /^Continue/ }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Languages and surfaces" })).toBeFocused();
  await expectNoAxeViolations(page, "Create a Project, step 3");

  await page.getByRole("button", { name: /Back/ }).click();
  await expect(step2).toBeFocused();
  await page.getByRole("button", { name: /Back/ }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Create the Project" })).toBeFocused();
  // Step 1 reopens for editing (D-074): unchanged, it only continues; changed, it saves and continues.
  await expect(page.getByLabel("Project name")).toHaveValue(name);
  await expect(page.getByLabel(/Short summary/)).toHaveValue("A test guide to the gallery.");
  const next = page.getByRole("button", { name: /^(Continue|Save and continue)/ });
  await expect(next).toHaveText(/^\s*Continue/);
  await page.getByLabel("Project name").fill(`${name} edited`);
  await expect(next).toHaveText(/Save and continue/);
  await next.click();
  await expect(step2).toBeFocused();
  await page.getByRole("button", { name: /Back/ }).click();
  await expect(page.getByLabel("Project name")).toHaveValue(`${name} edited`);

  // Steps already reached open from the bar.
  await steps.getByRole("button", { name: /Languages and surfaces/ }).click();
  await page.getByRole("button", { name: "Initialize" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
});
