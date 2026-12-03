import { expect, test } from "@playwright/test";
import { api, newProject } from "./support/api.ts";
import { expectNoAxeViolations } from "./support/a11y.ts";

/*
 * The Map editor shows the map as the visitor map design draws it (DECISIONS.md D-086): a "Find a place" list, type
 * tabs over the map, and a popup with "View details" and "Directions" for the item picked from the list or a pin.
 */
test("the visitor map lists, filters, and opens what is placed", async ({ page }) => {
  const project = await newProject("visitormap");
  const base = `/projects/${project.id}`;
  const kymi = await api<{ id: string }>("POST", `${base}/pois`, { title: "Kymi" });
  const vitala = await api<{ id: string }>("POST", `${base}/pois`, { title: "Vitala" });
  const map = await api<{ id: string }>("POST", `${base}/maps`, {
    internalName: "Kymi & surroundings",
    initialLatitude: 38.6,
    initialLongitude: 24.1,
    initialZoom: 12,
    minLatitude: 38.5,
    minLongitude: 24.0,
    maxLatitude: 38.7,
    maxLongitude: 24.2,
  });
  await api("POST", `${base}/maps/${map.id}/resources`, { resourceType: "POI", resourceId: kymi.id, latitude: 38.63, longitude: 24.1 }, 201);
  await api("POST", `${base}/maps/${map.id}/resources`, { resourceType: "POI", resourceId: vitala.id, latitude: 38.62, longitude: 24.07 }, 201);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${base}/maps/${map.id}`);
  const visitorMap = page.locator(".visitor-map");
  await expect(visitorMap.getByRole("heading", { name: "Kymi & surroundings" })).toBeVisible();
  await expect(visitorMap.getByText("2 of 2 places shown")).toBeVisible();

  // The Routes tab is offered only when the map has routes; with none, "All" and "Points of interest" remain.
  await expect(visitorMap.getByRole("button", { name: /^All/ })).toHaveAttribute("aria-pressed", "true");
  await expect(visitorMap.getByRole("button", { name: /^Routes/ })).toHaveCount(0);

  // Search narrows the list.
  await visitorMap.getByRole("searchbox", { name: "Search the map" }).fill("vit");
  await expect(visitorMap.locator(".vm-row")).toHaveCount(1);
  await visitorMap.getByRole("searchbox", { name: "Search the map" }).fill("");

  // A list row opens the popup; Escape closes it.
  await visitorMap.getByRole("button", { name: /Kymi.*Point of interest/ }).click();
  const popup = visitorMap.getByRole("dialog", { name: "Kymi" });
  await expect(popup).toBeVisible();
  await expect(popup.getByRole("link", { name: "Directions" })).toHaveAttribute("href", /openstreetmap\.org\/directions/);
  await expectNoAxeViolations(page, "Map editor with the visitor map popup");
  await page.keyboard.press("Escape");
  await expect(popup).toBeHidden();

  // A pin opens it too, and "View details" opens the point of interest's editor.
  await page.locator(".leaflet-marker-icon[title='Kymi']").click();
  await visitorMap.getByRole("dialog", { name: "Kymi" }).getByRole("button", { name: "View details" }).click();
  await expect(page).toHaveURL(new RegExp(`/pois/${kymi.id}$`));
});
