/*
 * The Gallery House collection's filters, shared by the phone (D-153) and the web (D-155): search by name or code, a
 * room, a Category, twelve at a time.
 */
import { computed, ref, watch, type Ref } from "vue";
import type { PreviewContext } from "@/workspace/previewModels";
import { floorPlanOf, museumContent } from "./content";

export function useCollection(ctx: Ref<PreviewContext>, museumId: Ref<string>) {
  const c = computed(() => museumContent(ctx.value, museumId.value));
  /** The rooms holding exhibits, with the design's "Room 1 · Figurines". */
  const rooms = computed(() => {
    const floors = c.value.floors.length ? c.value.floors.map((f) => f.id) : [museumId.value];
    return floors.flatMap((id) => floorPlanOf(ctx.value, museumId.value, id).rooms).filter((r) => r.count > 0);
  });
  const categories = computed(() => {
    const seen = new Map<string, string>();
    for (const e of c.value.exhibits) if (e.categoryId && e.category && !seen.has(e.categoryId)) seen.set(e.categoryId, e.category);
    return [...seen.entries()].map(([id, label]) => ({ id, label }));
  });
  
  const q = ref("");
  const room = ref<string | null>(null);
  const category = ref<string | null>(null);
  const PAGE = 12;
  const limit = ref(PAGE);
  watch([q, room, category], () => (limit.value = PAGE));
  const inRoom = computed(() => {
    const r = rooms.value.find((x) => x.id === room.value);
    return r ? c.value.exhibits.filter((e) => r.poiIds.has(e.target.id)) : c.value.exhibits;
  });
  const matching = computed(() => {
    const needle = q.value.trim().toLocaleLowerCase();
    return inRoom.value.filter(
      (e) => (!category.value || e.categoryId === category.value) && (!needle || `${e.title} ${e.code ?? ""}`.toLocaleLowerCase().includes(needle)),
    );
  });
  const shown = computed(() => matching.value.slice(0, limit.value));
  function reset() {
    q.value = "";
    room.value = null;
    category.value = null;
  }

  return { c, rooms, categories, q, room, category, PAGE, limit, inRoom, matching, shown, reset };
}
