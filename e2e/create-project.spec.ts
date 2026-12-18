import { expect, test } from "@playwright/test";
import { expectNoAxeViolations } from "./support/a11y.ts";

/*
 * Create a Project as a step bar (`12` §4, DECISIONS.md D-071): one step on screen at a time, the bar marks the
 * current step, focus moves to each new step's heading, Back returns to the previous step, and step 1 can still be
 * edited once the Catalogue holds the Project (D-074). Step 2 asks how visitors explore the place, one Template card
 * each with its examples; step 3 is the look, with filter chips over the style cards and a preview of the Home Page
 * on each surface; the Template's languages and surfaces are sent as they are (owner design 2026-12-18). Each step
 * passes axe.
 */
test("Create a Project: step bar forward, back, and initialize", async ({ page }) => {
  const run = `${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
  const name = `E2E stepper ${run}`;

  await page.goto("/projects/new");
  const steps = page.getByRole("navigation", { name: "Steps" });
  await expect(steps.locator("[aria-current=step]")).toContainText("Create the Project");
  await expect(steps.getByRole("button", { name: /How visitors explore it/ })).toBeDisabled();
  await expectNoAxeViolations(page, "Create a Project, step 1");

  await page.getByLabel("Project name").fill(name);
  // The slug is made from the name, lowercase, and never a field of its own (D-073).
  await expect(page.getByRole("textbox", { name: /slug/i })).toHaveCount(0);
  await expect(page.locator("#project-slug")).toContainText(`e2e-stepper-${run}`);
  await page.getByLabel(/Short summary/).fill("A test guide to the gallery.");
  await expect(page.getByText(/^\s*272 left\s*$/)).toBeVisible();
  await page.getByRole("button", { name: /Create Project/ }).click();

  const step2 = page.getByRole("heading", { level: 2, name: "How will visitors explore it?" });
  await expect(step2).toBeFocused();
  await expect(steps.locator("[aria-current=step]")).toContainText("How visitors explore it");
  await expect(steps.getByRole("button", { name: /How the app looks/ })).toBeDisabled();
  await expectNoAxeViolations(page, "Create a Project, step 2");

  // Each card says how visitors explore the place and what sets it apart; its examples can choose it.
  const kinds = page.getByRole("radiogroup", { name: "How will visitors explore it?" });
  const open = kinds.getByRole("radio", { name: "Open area" });
  await expect(kinds.getByRole("radio", { name: "Museum or site" })).toHaveAttribute("aria-checked", "true");
  await expect(kinds).toContainText("Location triggers");
  await kinds.getByRole("button", { name: "See examples of Open area" }).click();
  const examples = page.getByRole("dialog", { name: "Open area" });
  await expect(examples).toContainText("A nature park with hiking trails");
  await expectNoAxeViolations(page, "Create a Project, step 2 examples");
  await examples.getByRole("button", { name: "Choose Open area" }).click();
  await expect(examples).toHaveCount(0);
  await expect(open).toHaveAttribute("aria-checked", "true");
  await expect(page.getByText("Selected: Open area")).toBeVisible();

  await page.getByRole("button", { name: /^Continue/ }).click();
  const step3 = page.getByRole("heading", { level: 2, name: "How should the app look?" });
  await expect(step3).toBeFocused();

  // The look: filter chips narrow the style cards; a card is chosen as a toggle.
  const looks = page.getByRole("group", { name: "How should the app look?" });
  const allCount = await looks.getByRole("button").count();
  await page.getByRole("group", { name: "Show styles for" }).getByRole("button", { name: "Outdoor", exact: true }).click();
  await expect.poll(() => looks.getByRole("button").count()).toBeLessThan(allCount);
  const little = looks.getByRole("button", { name: /^Little Digs/ });
  await little.click();
  await expect(little).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Style: Little Digs")).toBeVisible();
  // Open area runs on the web and the phone; the preview opens on the phone.
  const previewOn = page.getByRole("group", { name: "Preview on" });
  await expect(previewOn.getByRole("button", { name: "Mobile" })).toHaveAttribute("aria-pressed", "true");
  await previewOn.getByRole("button", { name: "Web" }).click();
  await expect(previewOn.getByRole("button", { name: "Web" })).toHaveAttribute("aria-pressed", "true");
  await expectNoAxeViolations(page, "Create a Project, step 3 with a filter and a style chosen");

  await page.getByRole("button", { name: /Back/ }).click();
  await expect(step2).toBeFocused();
  await page.getByRole("button", { name: /Back/ }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Name your Project" })).toBeFocused();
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
  await steps.getByRole("button", { name: /How the app looks/ }).click();
  await page.getByRole("button", { name: "Create project", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
});
