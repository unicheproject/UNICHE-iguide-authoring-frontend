/*
 * The Gallery House floor plan's state, shared by the phone (D-150) and the web (D-155): the floors, the chosen floor,
 * the kind chips, the chosen room and the chosen exhibit, with the design's rules: a room narrows the plan to its
 * exhibits; a kind chip clears the exhibit, and the room unless it shows exhibits; a floor clears both.
 */
import { computed, ref, watch, type Ref } from "vue";
import { previewStrings } from "@/components/preview/strings";
import { titleOf, type PreviewContext } from "@/workspace/previewModels";
import { floorPlanOf, museumContent } from "./content";

export type PlanKind = "all" | "objects" | "routes" | "events";

export function usePlanState(ctx: Ref<PreviewContext>, museumId: Ref<string>, floorId: Ref<string | null>) {
  const t = computed(() => previewStrings(ctx.value.language));
  const floors = computed(() => {
    const list = museumContent(ctx.value, museumId.value).floors.map((f) => f.id);
    return (list.length ? list : [museumId.value]).map((id) => ({ id, label: titleOf(ctx.value, { type: "PLACE", id }), data: floorPlanOf(ctx.value, museumId.value, id) }));
  });
  const floorIndex = ref(Math.max(0, floors.value.findIndex((f) => f.id === floorId.value)));
  watch(floorId, (id) => (floorIndex.value = Math.max(0, floors.value.findIndex((f) => f.id === id))));
  const floor = computed(() => floors.value[floorIndex.value] ?? floors.value[0]);
  const f = computed(() => floor.value.data);

  const kind = ref<PlanKind>("all");
  const roomId = ref<string | null>(null);
  const chosen = ref<string | null>(null);
  function pickFloor(i: number) {
    floorIndex.value = i;
    roomId.value = null;
    chosen.value = null;
  }
  const chips = computed(() =>
    (
      [
        ["all", t.value.all, "#030712", true],
        ["objects", t.value.exhibits, "#4C1D8B", f.value.exhibits.length > 0],
        ["routes", t.value.routes, "#B4471F", f.value.routes.length > 0],
        ["events", t.value.events, "#1F8A55", f.value.events.length > 0],
      ] as [PlanKind, string, string, boolean][]
    )
      .filter((c) => c[3])
      .map(([key, label, dot]) => ({ key, label, dot })),
  );
  function pickKind(k: PlanKind) {
    kind.value = k;
    chosen.value = null;
    if (k !== "all" && k !== "objects") roomId.value = null;
  }
  const show = (k: PlanKind) => kind.value === "all" || kind.value === k;
  const room = computed(() => f.value.rooms.find((r) => r.id === roomId.value) ?? null);
  function pickRoom(id: string | null) {
    roomId.value = id === null || roomId.value === id ? null : id;
    chosen.value = null;
    if (kind.value !== "all" && kind.value !== "objects") kind.value = "objects";
  }
  const exhibitOn = (e: { roomId: string | null }) => show("objects") && (!room.value || e.roomId === room.value.id);
  const selected = computed(() => f.value.exhibits.find((e) => e.target.id === chosen.value) ?? null);
  const pick = (id: string | null) => (chosen.value = id === null || chosen.value === id ? null : id);

  return { t, floors, floorIndex, floor, f, kind, roomId, chosen, chips, room, selected, show, exhibitOn, pickFloor, pickKind, pickRoom, pick };
}
