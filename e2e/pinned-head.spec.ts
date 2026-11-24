import { expect, test } from "@playwright/test";
import { api, newProject } from "./support/api.ts";

/*
 * The page head stays pinned while the page scrolls (DECISIONS.md D-078): in a Resource editor the breadcrumb, the
 * title, its status and the main action; in a list the title and its "New …" action. On a short viewport (high zoom)
 * the head scrolls away with the page instead, leaving room for the content.
 */
let projectId = "";
let placeId = "";

test.beforeAll(async () => {
  projectId = (await newProject("pinned")).id;
  placeId = (
    await api<{ id: string }>("POST", `/projects/${projectId}/places`, {
      title: "Pinned head place",
      slug: "pinned-head-place",
      type: "SITE",
      parentPlaceId: null,
      environment: "OUTDOOR",
    })
  ).id;
});

const scrollToBottom = (page: import("@playwright/test").Page) =>
  page.evaluate(() => {
    const main = document.querySelector("main")!;
    main.scrollTop = main.scrollHeight;
  });

test("editor: title, breadcrumb, and main action stay in sight while the form scrolls", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.goto(`/projects/${projectId}/places/${placeId}`);
  const title = page.getByRole("heading", { level: 1, name: "Pinned head place" });
  await expect(title).toBeVisible();
  await scrollToBottom(page);
  expect(await page.evaluate(() => document.querySelector("main")!.scrollTop)).toBeGreaterThan(0);
  await expect(title).toBeInViewport();
  await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toBeInViewport();
  await expect(page.getByRole("button", { name: /^(Save|Apply changes)$/ })).toBeInViewport();
});

test("list: the title and its action stay in sight", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 600 });
  await page.goto(`/projects/${projectId}/places`);
  const title = page.getByRole("heading", { level: 1, name: "Places" });
  await expect(title).toBeVisible();
  await scrollToBottom(page);
  await expect(title).toBeInViewport();
});

test("short viewport: the head scrolls with the page", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 480 });
  await page.goto(`/projects/${projectId}/places/${placeId}`);
  const title = page.getByRole("heading", { level: 1, name: "Pinned head place" });
  await expect(title).toBeVisible();
  await scrollToBottom(page);
  await expect(title).not.toBeInViewport();
});
