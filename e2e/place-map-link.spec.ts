import { expect, test } from "@playwright/test";
import { api, newProject } from "./support/api.ts";
import { expectNoAxeViolations } from "./support/a11y.ts";

interface MapRow {
  id: string;
  version: number;
  placeId: string | null;
}

/*
 * A Spatial Area of kind Place edits its map on its own page (D-113 to D-115): the map attached to it shows inline,
 * a placement made there is saved with the page's one Save, and "Remove map" detaches it, after which the area offers
 * to find its area on the map again.
 */
test("an outdoor Spatial Area edits its map inline and saves it with the page", async ({ page }) => {
  const project = await newProject("areamap");
  const base = `/projects/${project.id}`;
  const area = await api<{ id: string }>("POST", `${base}/places`, { title: "Kymi", type: "AREA", environment: "OUTDOOR" });
  const poi = await api<{ id: string }>("POST", `${base}/pois`, { title: "Harbour", slug: "e2e-area-harbour", placeId: area.id, code: null });
  const created = await api<MapRow>("POST", `${base}/maps`, {
    internalName: "Kymi coast",
    placeId: area.id,
    initialLatitude: 38.63,
    initialLongitude: 24.1,
    initialZoom: 13,
  });
  const map = () => api<MapRow & { placements?: unknown[] }>("GET", `${base}/maps/${created.id}`);

  await page.goto(`${base}/places/${area.id}`);
  await expect(page.getByText("3 · Map")).toBeVisible();
  const ownList = page.getByRole("heading", { name: /In Kymi, not on the map/ });
  await expect(ownList).toBeVisible();
  await expectNoAxeViolations(page, "Spatial Area with its map inline");

  // Placing the area's own point and saving the page writes the map's placement.
  await page.getByRole("button", { name: "Place" }).first().click();
  await expect(page.getByText("Unsaved changes")).toBeVisible();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Unsaved changes")).toBeHidden();
  await expect.poll(async () => (await api<{ resourceId: string }[]>("GET", `${base}/maps/${created.id}/resources`)).map((p) => p.resourceId)).toContain(poi.id);

  // Removing the map detaches it; the area then offers to find its area again.
  await page.getByRole("button", { name: "Remove map" }).click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect.poll(async () => (await map()).placeId).toBeNull();
  await expect(page.getByRole("button", { name: "Find the area on the map" })).toBeVisible();
});
