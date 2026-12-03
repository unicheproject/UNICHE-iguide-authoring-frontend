import { placeTitle, type Place, type PlaceSetting, type PlaceType } from "@/platform/places";

/** A Place in hierarchy order, with its depth for indentation. */
export interface PlaceNode {
  place: Place;
  depth: number;
}

export interface PlaceOption {
  id: string;
  label: string;
  /** The Place's setting, so a new sub-place can take it over (DECISIONS.md D-057). */
  setting?: PlaceSetting;
}

/**
 * Orders Places as a tree: each parent is followed by its children, siblings by `sortOrder`. A Place whose
 * parent is missing from the list is shown at the top level.
 */
export function flattenPlaceTree(places: Place[]): PlaceNode[] {
  const ids = new Set(places.map((p) => p.id));
  const children = new Map<string | null, Place[]>();
  for (const place of places) {
    const parent = place.parentPlaceId && ids.has(place.parentPlaceId) ? place.parentPlaceId : null;
    children.set(parent, [...(children.get(parent) ?? []), place]);
  }
  for (const list of children.values()) list.sort((a, b) => a.sortOrder - b.sortOrder);

  const result: PlaceNode[] = [];
  const visited = new Set<string>();
  const walk = (parent: string | null, depth: number) => {
    for (const place of children.get(parent) ?? []) {
      if (visited.has(place.id)) continue;
      visited.add(place.id);
      result.push({ place, depth });
      walk(place.id, depth + 1);
    }
  };
  walk(null, 0);
  return result;
}

/**
 * Places that can contain `exclude` (or any Place when absent): not archived, not the Place itself, and not
 * one of its descendants. Labels are indented by depth.
 */
export function parentOptions(
  places: Place[],
  defaultLanguage: string | null,
  exclude?: string,
): PlaceOption[] {
  const blocked = new Set<string>();
  if (exclude) {
    blocked.add(exclude);
    let grew = true;
    while (grew) {
      grew = false;
      for (const p of places) {
        if (p.parentPlaceId && blocked.has(p.parentPlaceId) && !blocked.has(p.id)) {
          blocked.add(p.id);
          grew = true;
        }
      }
    }
  }
  return flattenPlaceTree(places)
    .filter(({ place }) => place.status !== "ARCHIVED" && !blocked.has(place.id))
    .map(({ place, depth }) => ({
      id: place.id,
      label: `${"   ".repeat(depth)}${placeTitle(place, null, defaultLanguage)}`,
    }));
}

/*
 * The four kinds of Spatial Area (D-113): Building, Floor and Room are indoor and carry a floor plan; Place is outdoor
 * and carries a geographic map. The backend keeps its eight types; a new Place is saved as AREA, and every other
 * outdoor type (Region, Destination, Site, Area, Other) reads as a Place.
 */
export type AreaKind = "BUILDING" | "FLOOR" | "ROOM" | "PLACE";
export const AREA_KINDS: readonly AreaKind[] = ["BUILDING", "FLOOR", "ROOM", "PLACE"];

export const AREA_KIND_LABELS: Record<AreaKind, string> = { BUILDING: "Building", FLOOR: "Floor", ROOM: "Room", PLACE: "Place" };
export const AREA_KIND_HINTS: Record<AreaKind, string> = {
  BUILDING: "A museum or building; holds floors. Floor plan",
  FLOOR: "One level of a building. Floor plan",
  ROOM: "A room or gallery. Floor plan",
  PLACE: "An outdoor site, area or trail. Map",
};

export function kindOf(place: { type: PlaceType; setting?: PlaceSetting }): AreaKind {
  if (place.type === "BUILDING" || place.type === "FLOOR" || place.type === "ROOM") return place.type;
  return place.type === "OTHER" && place.setting === "INDOOR" ? "ROOM" : "PLACE";
}
export const typeForKind = (kind: AreaKind): PlaceType => (kind === "PLACE" ? "AREA" : kind);
export const settingForKind = (kind: AreaKind): PlaceSetting => (kind === "PLACE" ? "OUTDOOR" : "INDOOR");

/** The areas an area of this kind may sit in: a Floor in a Building, a Room in a Floor or Building, a Building or Place in a Place. */
export const PARENT_KINDS: Record<AreaKind, AreaKind[]> = {
  BUILDING: ["PLACE"],
  FLOOR: ["BUILDING"],
  ROOM: ["FLOOR", "BUILDING"],
  PLACE: ["PLACE"],
};

/** A type as authors now read it: its kind (D-113). */
export function placeTypeLabel(type: PlaceType): string {
  return AREA_KIND_LABELS[kindOf({ type })];
}

/*
 * The author no longer picks the setting (DECISIONS.md D-057): it follows the type. Buildings, floors, and rooms are
 * indoor and use a floor plan; the other types are outdoor and use a geographic map; "Other" keeps the setting it has.
 */
const INDOOR_TYPES: readonly PlaceType[] = ["BUILDING", "FLOOR", "ROOM"];

export function settingForType(type: PlaceType, current: PlaceSetting): PlaceSetting {
  if (type === "OTHER") return current;
  return INDOOR_TYPES.includes(type) ? "INDOOR" : "OUTDOOR";
}
