<script setup lang="ts">
/*
 * The stand-in visitor app of Visitor app → Preview (`12` §3 Preview; DECISIONS.md D-015): a shell with the
 * Project's main menu and footer links when it has them (`03` §13, D-055), else a default menu, Home, a list per kind, search, and the detail screens of `ResourceContent`, navigated on a
 * stack with Back. Triggers arrive through `fire`: a QR code opens its target, a beacon or geo-proximity
 * area only suggests it (`03` §14, `13` §7). Drawn in the Project's theme and with its app shell choices
 * (`04` §9–11, `workspace/projectTheme.ts`): search and the language switcher where the shell puts them, a bottom
 * bar or a burger menu on mobile, tiles or a header menu on a kiosk's Home. The parent sets the theme's CSS
 * variables; the menu's labels follow the previewed language (`strings.ts`).
 */
import { computed, ref, watch } from "vue";
import type { Trigger } from "@/platform/triggers";
import { previewHas, type PreviewData } from "@/workspace/previewData";
import { cardImage, modelFor, summaryOf, titleMissing, titleOf, type PreviewContext } from "@/workspace/previewModels";
import type { PreviewMenuItem, PreviewModel, PreviewTarget } from "@/workspace/preview";
import type { PreviewTheme } from "@/workspace/projectTheme";
import { designOf } from "./themes";
import { Map as MapIcon, Maximize, Search, X } from "lucide-vue-next";
import RegionScreen from "./themes/aegean/mobile/RegionScreen.vue";
import RouteScreen from "./themes/aegean/mobile/RouteScreen.vue";
import EventScreen from "./themes/aegean/mobile/EventScreen.vue";
import PoiScreen from "./themes/aegean/mobile/PoiScreen.vue";
import AegeanKiosk from "./themes/aegean/kiosk/AegeanKiosk.vue";
import WebRegion from "./themes/aegean/web/WebRegion.vue";
import WebMap from "./themes/aegean/web/WebMap.vue";
import WebList from "./themes/aegean/web/WebList.vue";
import WebPoi from "./themes/aegean/web/WebPoi.vue";
import WebRoute from "./themes/aegean/web/WebRoute.vue";
import WebEvent from "./themes/aegean/web/WebEvent.vue";
import WebGuide from "./themes/aegean/web/WebGuide.vue";
import GalleryHome from "./themes/gallery/mobile/GalleryHome.vue";
import GalleryTabBar, { type GalleryTab } from "./themes/gallery/mobile/GalleryTabBar.vue";
import CodeEntry from "./themes/gallery/mobile/CodeEntry.vue";
import GalleryPlan from "./themes/gallery/mobile/GalleryPlan.vue";
import GalleryGuides from "./themes/gallery/mobile/GalleryGuides.vue";
import GalleryGuide from "./themes/gallery/mobile/GalleryGuide.vue";
import GalleryCollection from "./themes/gallery/mobile/GalleryCollection.vue";
import GalleryExhibit from "./themes/gallery/mobile/GalleryExhibit.vue";
import GalleryWebHeader, { type GalleryWebTab } from "./themes/gallery/web/GalleryWebHeader.vue";
import GalleryWebHome from "./themes/gallery/web/GalleryWebHome.vue";
import GalleryWebPlan from "./themes/gallery/web/GalleryWebPlan.vue";
import GalleryWebGuides from "./themes/gallery/web/GalleryWebGuides.vue";
import GalleryWebGuide from "./themes/gallery/web/GalleryWebGuide.vue";
import GalleryWebCollection from "./themes/gallery/web/GalleryWebCollection.vue";
import GalleryWebExhibit from "./themes/gallery/web/GalleryWebExhibit.vue";
import { museumContent, museumOf } from "./themes/gallery/content";
import ResourceContent from "./ResourceContent.vue";
import { previewStrings } from "./strings";
import type { Surface } from "./surfaces";

const props = defineProps<{
  data: PreviewData;
  language: string | null;
  defaultLanguage: string | null;
  surface: Surface;
  appName: string;
  theme: PreviewTheme;
  timeZone?: string | null;
  /** The PRIMARY Navigation; while it has no items a default menu of the content kinds stands in. */
  menu?: PreviewMenuItem[];
  /** The FOOTER links. */
  footer?: PreviewMenuItem[];
  /**
   * A screen the app opens on, over Home, such as an editor's live form (D-130): the editors' "Preview in app" draws it
   * inside the whole app, menus included; Back or Home leave it, as in the app.
   */
  start?: PreviewModel | null;
}>();
/** The kiosk of the network styles asks for another language (D-141). */
const emit = defineEmits<{ language: [code: string] }>();

type Kind = PreviewTarget["type"];
type Screen =
  | { kind: "home" }
  | { kind: "start" }
  | { kind: "list"; type: Kind }
  | { kind: "detail"; target: PreviewTarget; note?: string }
  | { kind: "search" }
  /** A region's own pages under the network styles (D-138): its points of interest, its whole map. */
  | { kind: "region"; placeId: string; view: "pois" | "routes" | "guides" | "events" | "photos" | "map" }
  /** The Gallery House floor plan (D-150), on a floor. */
  | { kind: "plan"; floorId: string | null };

const t = computed(() => previewStrings(props.language));
const KINDS = computed<{ type: Kind; label: string }[]>(() => [
  { type: "PLACE", label: t.value.places },
  { type: "POI", label: t.value.pois },
  { type: "ROUTE", label: t.value.routes },
  { type: "GUIDE", label: t.value.guides },
  { type: "EVENT", label: t.value.events },
]);
const kindLabel = (type: Kind) => KINDS.value.find((k) => k.type === type)!.label;

/** One entry of the menu the shell draws: a link, or a heading whose entries open under it. */
interface Entry {
  key: string;
  label: string;
  active: boolean;
  run?: () => void;
  children: Entry[];
}
const openGroup = ref<string | null>(null);
function toEntry(item: PreviewMenuItem): Entry {
  const target = item.target && previewHas(props.data, item.target) ? item.target : null;
  const s = screen.value;
  const self: Entry = {
    key: item.key,
    label: item.label,
    active: !!target && s.kind === "detail" && s.target.type === target.type && s.target.id === target.id,
    run: target ? () => go({ kind: "detail", target }, true) : undefined,
    children: [],
  };
  // Entries whose target this mode does not show are left out, as the runtime leaves out dead entries.
  const children = item.children.map(toEntry).filter((e) => e.run || e.children.length);
  // A link with entries under it opens them, itself first.
  return children.length ? { ...self, children: self.run ? [self, ...children] : children } : self;
}
const entries = computed<Entry[]>(() =>
  props.menu?.length
    ? props.menu.map(toEntry).filter((e) => e.run || e.children.length)
    : KINDS.value.map((k) => ({
        key: k.type,
        label: k.label,
        active: screen.value.kind === "list" && screen.value.type === k.type,
        run: () => go({ kind: "list", type: k.type }, true),
        children: [],
      })),
);
const footerEntries = computed(() => (props.footer ?? []).map(toEntry).filter((e) => e.run));
/** An entry with entries under it opens them; a link runs. */
function choose(entry: Entry) {
  if (entry.children.length) {
    openGroup.value = openGroup.value === entry.key ? null : entry.key;
    return;
  }
  openGroup.value = null;
  entry.run?.();
}
const groupEntries = computed(() => entries.value.find((e) => e.key === openGroup.value)?.children ?? []);
const shell = computed(() => props.theme.shell);
const menuOpen = ref(false);
/** A kiosk with tiles on Home shows no header menu (`04` §11 `kioskHome`). */
const tiles = computed(() => props.surface === "KIOSK" && shell.value.kioskHome === "TILES");
const logo = computed(() => (props.surface === "MOBILE" ? props.theme.compactLogoUrl : props.theme.logoUrl));

const stack = ref<Screen[]>(props.start ? [{ kind: "home" }, { kind: "start" }] : [{ kind: "home" }]);
const screen = computed(() => stack.value[stack.value.length - 1]);
const suggestion = ref<{ target: PreviewTarget; text: string } | null>(null);
const query = ref("");
const scroller = ref<HTMLElement | null>(null);
/** Past the region's hero, the transparent header turns solid so it stays readable (D-138). */
const scrolled = ref(false);
const onScroll = () => (scrolled.value = (scroller.value?.scrollTop ?? 0) > 160);

const ctx = computed<PreviewContext>(() => ({
  data: props.data,
  language: props.language,
  defaultLanguage: props.defaultLanguage,
  timeZone: props.timeZone,
}));
const wide = computed(() => props.surface !== "MOBILE");
const mobile = computed(() => props.surface === "MOBILE");

function go(next: Screen, replace = false) {
  menuOpen.value = false;
  openGroup.value = null;
  stack.value = replace ? [{ kind: "home" }, ...(next.kind === "home" ? [] : [next])] : [...stack.value, next];
  scrolled.value = false;
  scroller.value?.scrollTo({ top: 0 });
}
function back() {
  if (stack.value.length > 1) stack.value = stack.value.slice(0, -1);
}
const open = (target: PreviewTarget, note?: string) => go({ kind: "detail", target, note });

/** Resources of one kind in their order, featured ones first on Home. */
function idsOf(type: Kind): string[] {
  const d = props.data;
  const list: { id: string; featured: boolean; sortOrder: number }[] =
    type === "PLACE" ? d.places : type === "POI" ? d.pois : type === "ROUTE" ? d.routes : type === "GUIDE" ? d.guides : d.events;
  return [...list].sort((a, b) => a.sortOrder - b.sortOrder).map((r) => r.id);
}
const featured = computed(() => {
  const d = props.data;
  const pick = (type: Kind, list: { id: string; featured: boolean }[]) => list.filter((r) => r.featured).map((r) => ({ type, id: r.id }));
  return [...pick("POI", d.pois), ...pick("ROUTE", d.routes), ...pick("GUIDE", d.guides), ...pick("EVENT", d.events), ...pick("PLACE", d.places)];
});

const card = (target: PreviewTarget) => ({
  target,
  title: titleOf(ctx.value, target),
  titleMissing: titleMissing(ctx.value, target),
  summary: summaryOf(ctx.value, target),
  image: cardImage(ctx.value, target),
});

const detail = computed(() => (screen.value.kind === "detail" ? modelFor(ctx.value, screen.value.target) : null));

/** The theme design whose screens this style shows (D-145); the Aegean screens below switch on it. */
const aegean = computed(() => designOf(props.theme.styleKey) === "aegean");
/** The Aegean web pages (owner designs "Κέρκυρα — web" and "Χάρτης — web", D-148). */
const aegeanWeb = computed(() => aegean.value && props.surface === "WEB");
/** Where the Aegean theme has its own pages: the phone and the web (the kiosk is AegeanKiosk). */
const aegeanPages = computed(() => aegean.value && (mobile.value || props.surface === "WEB"));

/**
 * The region home (D-138): with a "Several sites in one app" style, a Place opens on a phone as one region of the
 * network, under a transparent header.
 */
const region = computed<{ model: PreviewModel; placeId: string; view: "home" | "pois" | "routes" | "guides" | "events" | "photos" | "map" } | null>(() => {
  const s = screen.value;
  if (s.kind === "region") {
    // The editor's live form when it is this Place, else the saved one.
    const model = props.start?.placeId === s.placeId ? props.start : modelFor(ctx.value, { type: "PLACE", id: s.placeId });
    return model ? { model, placeId: s.placeId, view: s.view } : null;
  }
  if (!aegeanPages.value) return null;
  const model = s.kind === "start" ? props.start : s.kind === "detail" ? detail.value : null;
  return model?.placeId ? { model, placeId: model.placeId, view: "home" } : null;
});
/** A Route on a phone with the same styles: its own page (D-140). */
const routePage = computed<{ model: PreviewModel; routeId: string } | null>(() => {
  if (!aegeanPages.value) return null;
  const model = screen.value.kind === "start" ? props.start : screen.value.kind === "detail" ? detail.value : null;
  return model?.routeId ? { model, routeId: model.routeId } : null;
});
/** An Event on a phone with the same styles: its own page (D-143). */
const eventPage = computed<PreviewModel | null>(() => {
  if (!aegeanPages.value) return null;
  const model = screen.value.kind === "start" ? props.start : screen.value.kind === "detail" ? detail.value : null;
  return model?.event ? model : null;
});
/** A point of interest on a phone with the Aegean theme: its own page (D-145). */
const poiPage = computed<PreviewModel | null>(() => {
  if (!aegeanPages.value) return null;
  const model = screen.value.kind === "start" ? props.start : screen.value.kind === "detail" ? detail.value : null;
  return model?.poi ? model : null;
});
/** A guide on the web with the Aegean theme (D-148). */
const guidePage = computed<PreviewModel | null>(() => {
  if (!aegeanWeb.value) return null;
  const model = screen.value.kind === "start" ? props.start : screen.value.kind === "detail" ? detail.value : null;
  return model?.target?.type === "GUIDE" ? model : null;
});
/** The Gallery House phone (D-149): its own home, the design's fixed tabs and the code sheet. */
const galleryPhone = computed(() => mobile.value && designOf(props.theme.styleKey) === "gallery");
/** The Gallery House web (D-155): its own header, pages and footer. */
const galleryWeb = computed(() => props.surface === "WEB" && designOf(props.theme.styleKey) === "gallery");
/** Either: the museum's own screens, on the phone or the web. */
const gallerySite = computed(() => galleryPhone.value || galleryWeb.value);
const museumId = computed(() => (gallerySite.value ? museumOf(props.data, props.start?.placeId) : null));
/** The museum's home: on Home, and when the app opened on the museum itself (the editor's live form). */
const galleryHome = computed<PreviewModel | null>(() => {
  if (!gallerySite.value || !museumId.value) return null;
  const s = screen.value;
  if (s.kind === "start" && props.start?.placeId === museumId.value) return props.start;
  if (s.kind !== "home") return null;
  return props.start?.placeId === museumId.value ? props.start : modelFor(ctx.value, { type: "PLACE", id: museumId.value });
});
/** The museum's guides list (D-151), in place of the plain list of guides. */
const galleryGuides = computed(() => gallerySite.value && !!museumId.value && screen.value.kind === "list" && screen.value.type === "GUIDE");
/** A guide's page (D-152), from a card or when the app opened on the guide (the editor's live form). */
const galleryGuide = computed<{ id: string; model: PreviewModel | null } | null>(() => {
  if (!gallerySite.value || !museumId.value) return null;
  const s = screen.value;
  if (s.kind === "detail" && s.target.type === "GUIDE") return { id: s.target.id, model: detail.value };
  if (s.kind === "start" && props.start?.target?.type === "GUIDE") return { id: props.start.target.id, model: props.start };
  return null;
});
/** The museum's collection (D-153), in place of the plain list of points of interest. */
const galleryCollection = computed(() => gallerySite.value && !!museumId.value && screen.value.kind === "list" && screen.value.type === "POI");
/** One of the museum's exhibits (D-154), from a card, the code sheet, or when the app opened on it. */
const galleryExhibit = computed<PreviewModel | null>(() => {
  if (!gallerySite.value || !museumId.value) return null;
  const s = screen.value;
  const model = s.kind === "start" ? props.start : s.kind === "detail" ? detail.value : null;
  return model?.target?.type === "POI" && museumExhibits.value.includes(model.target.id) ? model : null;
});
const museumExhibits = computed(() => (museumId.value ? museumContent(ctx.value, museumId.value).exhibits.map((e) => e.target.id) : []));
const codeOpen = ref(false);
/** The floor the plan tab opens: the first floor with a plan, else the museum. */
const planPlace = computed(() => {
  if (!museumId.value) return null;
  const floors = museumContent(ctx.value, museumId.value).floors;
  return floors.find((f) => props.data.floorPlans.some((p) => p.placeId === f.id))?.id ?? floors[0]?.id ?? museumId.value;
});
const galleryTab = computed<GalleryTab | null>(() => {
  const s = screen.value;
  if (galleryHome.value) return "home";
  if (s.kind === "list") return s.type === "POI" ? "collection" : s.type === "ROUTE" ? "routes" : null;
  if (s.kind === "plan") return "plan";
  return null;
});
const galleryWebTab = computed<GalleryWebTab | null>(() => {
  const s = screen.value;
  if (galleryHome.value) return "home";
  if (s.kind === "plan") return "visit";
  if (s.kind === "list") return s.type === "POI" ? "collection" : s.type === "ROUTE" ? "routes" : null;
  if (s.kind === "detail") return s.target.type === "POI" ? "collection" : s.target.type === "ROUTE" ? "routes" : null;
  return null;
});
function galleryWebGo(tab: GalleryWebTab) {
  galleryGo(tab === "visit" ? "plan" : tab);
}
function galleryGo(tab: GalleryTab) {
  if (tab === "home") go({ kind: "home" }, true);
  else if (tab === "collection") go({ kind: "list", type: "POI" }, true);
  else if (tab === "routes") go({ kind: "list", type: "ROUTE" }, true);
  else go({ kind: "plan", floorId: planPlace.value }, true);
}
/** The place's photos, for the web's photos page. */
const regionPhotos = computed(() => {
  const all = (region.value?.model.blocks ?? []).flatMap((b) => (b.type === "hero" ? [b.image] : b.type === "gallery" ? b.images : []));
  return all.filter((p, i) => all.findIndex((x) => x.url === p.url) === i);
});
const routeScreen = ref<{ mode: "page" | "map" | "walk"; openMap: () => void } | null>(null);
/** The route page's "Open map", in the header while the page shows and the route has a map. */
const routeMapButton = computed(() => mobile.value && !!routePage.value && routeScreen.value?.mode === "page" && routePage.value.model.blocks.some((b) => b.type === "route" && !b.indoor && b.stops.some((x) => x.lat !== null)));
/** The header floats over the screen, with round buttons: the region and route pages (D-138, D-140). */
const floating = computed(() => mobile.value && (!!region.value || !!routePage.value || !!eventPage.value || !!poiPage.value));
/** The search on a region's map (D-138). */
const mapQuery = ref("");
/** The search of a region's home (D-147): only there, and only within the region; cleared on leaving it. */
const homeQuery = ref("");
const headerQuery = computed({
  get: () => (region.value?.view === "map" ? mapQuery.value : homeQuery.value),
  set: (v: string) => (region.value?.view === "map" ? (mapQuery.value = v) : (homeQuery.value = v)),
});
watch(
  () => [region.value?.placeId, region.value?.view],
  () => {
    if (region.value?.view !== "home") homeQuery.value = "";
  },
);
/** The region list's way to the map, in the header (D-138). */
const regionMapButton = computed(() => mobile.value && ["pois", "routes", "guides", "events"].includes(region.value?.view ?? "") && !!region.value?.model.blocks.some((b) => b.type === "map"));

const results = computed(() => {
  const q = query.value.trim().toLowerCase();
  if (!q) return [];
  return KINDS.value.flatMap(({ type }) => idsOf(type).map((id) => ({ type, id })))
    .filter((t) => {
      const poi = t.type === "POI" ? props.data.pois.find((p) => p.id === t.id) : undefined;
      return [titleOf(ctx.value, t), summaryOf(ctx.value, t)?.text ?? "", poi?.code ?? ""].some((s) => s.toLowerCase().includes(q));
    })
    .map(card);
});

/** The wordmark of App settings → Appearance, or the Project name. */
const brand = computed(() => props.theme.wordmark ?? props.appName);
const networkKiosk = computed(() => props.surface === "KIOSK" && aegean.value);

const screenTitle = computed(() => {
  const s = screen.value;
  if (s.kind === "list") return kindLabel(s.type);
  if (s.kind === "search") return t.value.search;
  if (s.kind === "detail") return detail.value?.kindLabel ?? "";
  if (s.kind === "start") return props.start?.kindLabel ?? "";
  if (s.kind === "region") return s.view === "map" ? t.value.map : s.view === "routes" ? t.value.routes : s.view === "guides" ? t.value.guides : s.view === "events" ? t.value.events : s.view === "photos" ? t.value.photos : t.value.poisLong;
  return brand.value;
});

/** A trigger reaching the app, as the runtime's trigger handler would receive it (`12` §3 Preview). */
function fire(trigger: Trigger) {
  // Trigger targets and preview targets name the kinds alike (DECISIONS.md D-018).
  const target: PreviewTarget = { type: trigger.targetResourceType, id: trigger.targetResourceId };
  if (!previewHas(props.data, target)) {
    suggestion.value = { target, text: "What this trigger opens is not shown in this mode." };
    return;
  }
  if (trigger.triggerType === "QR_CODE") {
    suggestion.value = null;
    open(target, `Opened by QR code ${trigger.code}`);
  } else {
    suggestion.value = { target, text: `Nearby: ${titleOf(ctx.value, target)}` };
  }
}
defineExpose({ fire, home: () => go({ kind: "home" }, true) });

// A detail whose Resource left the mode (Live hides drafts) falls back to Home.
watch(
  () => props.data,
  () => {
    if (screen.value.kind === "detail" && !detail.value) go({ kind: "home" }, true);
  },
);
</script>

<template>
  <!-- The Aegean theme's kiosk has its own screens and shell (D-141, D-145). -->
  <AegeanKiosk
    v-if="networkKiosk"
    :data="data"
    :language="language"
    :default-language="defaultLanguage"
    :time-zone="timeZone"
    :app-name="brand"
    :start="start"
    @language="emit('language', $event)"
  />
  <div v-else class="relative flex h-full min-h-0 flex-col">
    <!-- Shell: the PRIMARY Navigation, or a default menu while it has no items. -->
    <GalleryWebHeader
      v-if="galleryWeb"
      :brand="brand"
      :logo="logo"
      :current="galleryWebTab"
      :languages="data.languages"
      :language="language"
      @go="galleryWebGo"
      @language="emit('language', $event)"
    />
    <header
      v-else-if="!galleryHome && screen.kind !== 'plan' && !galleryGuides && !galleryGuide && !galleryCollection && !galleryExhibit"
      class="flex items-center gap-[1em] px-[1.4em] py-[0.9em]"
      :class="
        floating
          ? `absolute inset-x-0 top-0 z-[5] transition-colors duration-200 ${
              region?.view === 'map' ? '' : scrolled || (region?.view === 'home' && homeQuery.trim()) ? 'bg-[var(--t-bg)] shadow-[0_2px_8px_rgba(0,0,0,0.12)]' : region?.view === 'home' || eventPage || poiPage || (routePage && routeScreen?.mode !== 'map') ? '' : 'bg-[var(--t-bg)]'
            }`
          : aegeanWeb
            ? 'min-h-[4.2em] flex-none bg-[var(--t-primary)] !py-[0.6em] text-[var(--t-on-primary)]'
            : 'bg-[var(--t-primary)] text-[var(--t-on-primary)]'
      "
    >
      <button
        v-if="stack.length > 1 || floating"
        type="button"
        :class="floating ? 'flex h-[2.3em] w-[2.3em] flex-none items-center justify-center rounded-full bg-white text-[1em] text-[#1a1a1a] shadow-[0_2px_8px_rgba(0,0,0,0.18)]' : 'text-[1.2em]'"
        :aria-label="t.back"
        @click="stack.length > 1 ? back() : go({ kind: 'home' }, true)"
      >
        {{ floating || aegeanWeb ? "‹" : "←" }}
      </button>
      <button
        v-if="mobile && shell.mobileMenu === 'BURGER' && !galleryPhone"
        type="button"
        :class="floating ? 'flex h-[2.3em] w-[2.3em] flex-none items-center justify-center rounded-full bg-white text-[0.8em] text-[#1a1a1a] shadow-[0_2px_8px_rgba(0,0,0,0.18)]' : 'text-[1.2em]'"
        :aria-label="t.menu" :aria-expanded="menuOpen" @click="menuOpen = !menuOpen">☰</button>
      <button type="button" class="flex min-w-0 items-center gap-[0.5em]" @click="go({ kind: 'home' }, true)">
        <img v-if="logo" :src="logo" alt="" class="h-[1.6em] w-auto flex-none object-contain" />
        <span v-if="!floating" class="truncate font-bold [font-family:var(--t-heading)]" :class="aegeanWeb ? 'text-[1.3em]' : 'text-[1.15em]'">{{
          mobile ? screenTitle : aegeanWeb && region?.view === "map" ? (region.model.title?.text ?? brand) : brand
        }}</span>
      </button>
      <nav v-if="!mobile && !tiles" class="flex items-center text-[0.9em]" :class="aegeanWeb ? 'ms-[0.8em] flex-1 flex-wrap gap-x-[1.4em] gap-y-[0.2em] font-medium' : 'ml-auto gap-[1.2em]'">
        <button
          type="button"
          :class="aegeanWeb ? (screen.kind === 'home' ? 'web-link is-current' : 'web-link') : screen.kind === 'home' ? 'underline underline-offset-4 font-bold' : 'opacity-85'"
          @click="go({ kind: 'home' }, true)"
        >
          {{ t.home }}
        </button>
        <div v-for="e in entries" :key="e.key" class="relative">
          <button
            type="button"
            :class="aegeanWeb ? (e.active ? 'web-link is-current' : 'web-link') : e.active ? 'underline underline-offset-4 font-bold' : 'opacity-85'"
            :aria-expanded="e.children.length ? openGroup === e.key : undefined"
            @click="choose(e)"
          >
            {{ e.label }}<span v-if="e.children.length" aria-hidden="true"> ▾</span>
          </button>
          <div
            v-if="openGroup === e.key"
            class="absolute right-0 top-[calc(100%+0.6em)] z-10 flex min-w-[12em] flex-col rounded-[var(--t-radius)] bg-[var(--t-bg)] py-[0.3em] text-[var(--t-text)] shadow-lg"
          >
            <button
              v-for="c in e.children"
              :key="c.key"
              type="button"
              class="px-[1em] py-[0.5em] text-start"
              :class="{ 'font-bold': c.active }"
              @click="choose(c)"
            >
              {{ c.label }}
            </button>
          </div>
        </div>
      </nav>
      <label
        v-if="mobile && (region?.view === 'map' || region?.view === 'home')"
        class="flex h-[2.3em] min-w-0 flex-1 items-center gap-[0.5em] rounded-full bg-[var(--t-surface,#fff)] px-[0.9em] text-[0.8em] shadow-[0_2px_8px_rgba(20,33,61,0.15)]"
      >
        <Search class="h-[1.1em] w-[1.1em] flex-none text-[var(--t-muted)]" aria-hidden="true" />
        <input v-model="headerQuery" type="search" :placeholder="t.searchArea" :aria-label="t.searchArea" class="min-w-0 flex-1 bg-transparent outline-none placeholder:text-[var(--t-muted)]" />
      </label>
      <button
        v-if="regionMapButton && region"
        type="button"
        class="ml-auto flex flex-none items-center gap-[0.4em] rounded-full bg-[var(--t-surface,var(--t-bg))] px-[0.9em] py-[0.45em] text-[0.75em] font-bold text-[var(--t-accent)] shadow-[0_1px_4px_rgba(0,0,0,0.1)]"
        @click="go({ kind: 'region', placeId: region.placeId, view: 'map' })"
      >
        <MapIcon class="h-[1.1em] w-[1.1em]" aria-hidden="true" />{{ t.map }}
      </button>
      <button
        v-if="routeMapButton"
        type="button"
        class="ml-auto flex flex-none items-center gap-[0.4em] rounded-full bg-[var(--t-surface,var(--t-bg))] px-[0.9em] py-[0.45em] text-[0.75em] font-bold text-[var(--t-accent)] shadow-[0_1px_4px_rgba(0,0,0,0.1)]"
        @click="routeScreen?.openMap()"
      >
        <Maximize class="h-[1.05em] w-[1.05em]" aria-hidden="true" />{{ t.openMap }}
      </button>
      <button
        v-if="shell.search === 'HEADER' && !aegeanPages"
        type="button"
        :class="[
          { 'ml-auto': (mobile || tiles) && !regionMapButton && !routeMapButton },
          floating
            ? 'flex h-[2.3em] w-[2.3em] flex-none items-center justify-center rounded-full bg-white text-[0.8em] text-[#1a1a1a] shadow-[0_2px_8px_rgba(0,0,0,0.18)]'
            : 'flex-none rounded-full border border-current px-[0.9em] py-[0.2em] text-[0.7em] font-bold uppercase tracking-[0.06em]',
        ]"
        :aria-label="t.search"
        @click="go({ kind: 'search' })"
      >
        <Search v-if="floating" class="h-[1.1em] w-[1.1em]" aria-hidden="true" /><template v-else>{{ t.search }}</template>
      </button>
      <span
        v-if="shell.languageSwitcher === 'HEADER'"
        class="flex-none font-bold uppercase"
        :class="[
          { 'ml-auto': shell.search !== 'HEADER' && !regionMapButton && !routeMapButton && (mobile || tiles) },
          floating
            ? 'flex h-[2.3em] w-[2.3em] items-center justify-center rounded-full bg-[var(--t-primary)] text-[0.8em] text-[var(--t-on-primary)] shadow-[0_2px_8px_rgba(0,0,0,0.18)]'
            : aegeanWeb
              ? 'flex h-[2.6em] items-center rounded-full border-[1.5px] border-current px-[1em] text-[0.8em]'
              : 'rounded-full border border-current px-[0.7em] py-[0.15em] text-[0.7em]',
        ]"
        :title="t.language"
      >
        {{ language ?? "—" }}<template v-if="!floating"> ▾</template>
      </span>
    </header>

    <!--
      The burger menu (`04` §11 `mobileMenu`): a full screen in the theme's main colour over the whole app, so nothing
      of the screen behind shows (owner, D-146); its own Close, then the entries one below the other.
    -->
    <nav
      v-if="mobile && menuOpen"
      class="absolute inset-0 z-[1200] flex flex-col bg-[var(--t-primary)] text-[var(--t-on-primary)]"
      :aria-label="t.menu"
      @keydown.esc="menuOpen = false"
    >
      <div class="flex flex-none items-center gap-[0.8em] px-[1.4em] py-[0.9em]">
        <img v-if="logo" :src="logo" alt="" class="h-[1.6em] w-auto flex-none object-contain" />
        <span class="min-w-0 flex-1 truncate text-[1.15em] font-bold [font-family:var(--t-heading)]">{{ brand }}</span>
        <button
          type="button"
          class="flex h-[2.3em] w-[2.3em] flex-none items-center justify-center rounded-full bg-white/15 text-[0.8em]"
          :aria-label="t.close"
          @click="menuOpen = false"
        >
          <X class="h-[1.2em] w-[1.2em]" aria-hidden="true" />
        </button>
      </div>
      <div class="min-h-0 flex-1 overflow-y-auto pb-[1.2em]">
        <button type="button" class="menu-entry" :aria-current="screen.kind === 'home' ? 'page' : undefined" @click="go({ kind: 'home' }, true)">{{ t.home }}</button>
        <template v-for="e in entries" :key="e.key">
          <button v-if="!e.children.length" type="button" class="menu-entry" :aria-current="e.active ? 'page' : undefined" @click="choose(e)">
            {{ e.label }}
          </button>
          <span v-else class="block px-[1.4em] pb-[0.3em] pt-[1.1em] text-[0.72em] font-bold uppercase tracking-[0.08em] opacity-70">
            {{ e.label }}
          </span>
          <button
            v-for="c in e.children"
            :key="c.key"
            type="button"
            class="menu-entry !ps-[2.4em] !font-normal"
            :aria-current="c.active ? 'page' : undefined"
            @click="choose(c)"
          >
            {{ c.label }}
          </button>
        </template>
      </div>
    </nav>

    <!-- A heading chosen in the bottom bar opens its entries above it. -->
    <nav v-if="mobile && shell.mobileMenu === 'BOTTOM_BAR' && groupEntries.length" class="absolute inset-x-0 bottom-[3.1em] z-10 flex flex-col bg-[var(--t-bg)] shadow-lg">
      <button
        v-for="c in groupEntries"
        :key="c.key"
        type="button"
        class="border-t border-[var(--t-border)] px-[1.4em] py-[0.9em] text-start font-semibold"
        @click="choose(c)"
      >
        {{ c.label }}
      </button>
    </nav>

    <div v-if="suggestion" class="flex items-center gap-[0.8em] bg-[var(--t-tint)] px-[1.4em] py-[0.6em] text-[0.9em]">
      <span class="text-[var(--t-accent)]">◎</span>
      <span class="flex-1">{{ suggestion.text }}</span>
      <button
        v-if="data.pois.some((p) => p.id === suggestion!.target.id)"
        type="button"
        class="font-bold text-[var(--t-accent)]"
        @click="open(suggestion.target); suggestion = null"
      >
        Open
      </button>
      <button type="button" aria-label="Dismiss" class="text-[var(--t-muted)]" @click="suggestion = null">×</button>
    </div>

    <div ref="scroller" class="min-h-0 flex-1 overflow-y-auto" @scroll.passive="onScroll">
      <!-- The Gallery House home on a phone (D-149). -->
      <GalleryHome
        v-if="galleryPhone && galleryHome && museumId"
        :model="galleryHome"
        :museum-id="museumId"
        :ctx="ctx"
        :brand="brand"
        :language="language"
        @open="open($event)"
        @list="go({ kind: 'list', type: $event })"
        @scan="codeOpen = true"
        @plan="go({ kind: 'plan', floorId: $event })"
      />
      <GalleryPlan
        v-else-if="galleryPhone && screen.kind === 'plan' && museumId"
        :ctx="ctx"
        :museum-id="museumId"
        :floor-id="screen.floorId"
        :language="language"
        @open="open($event)"
        @back="stack.length > 1 ? back() : go({ kind: 'home' }, true)"
      />
      <GalleryGuide
        v-else-if="galleryPhone && galleryGuide && museumId"
        :key="galleryGuide.id"
        :ctx="ctx"
        :museum-id="museumId"
        :guide-id="galleryGuide.id"
        :model="galleryGuide.model"
        :language="language"
        @open="open($event)"
        @plan="go({ kind: 'plan', floorId: $event })"
        @back="stack.length > 1 ? back() : go({ kind: 'home' }, true)"
      />
      <GalleryExhibit
        v-else-if="galleryPhone && galleryExhibit && museumId"
        :key="galleryExhibit.target?.id"
        :model="galleryExhibit"
        :data="data"
        :language="language"
        :default-language="defaultLanguage"
        :time-zone="timeZone"
        :museum-id="museumId"
        :scanned="screen.kind === 'detail' && screen.note === t.scanned"
        @open="open($event)"
        @plan="go({ kind: 'plan', floorId: $event })"
        @back="stack.length > 1 ? back() : go({ kind: 'home' }, true)"
      />
      <GalleryCollection
        v-else-if="galleryPhone && galleryCollection && museumId"
        :ctx="ctx"
        :museum-id="museumId"
        :brand="brand"
        :language="language"
        @open="open($event)"
        @scan="codeOpen = true"
        @back="stack.length > 1 ? back() : go({ kind: 'home' }, true)"
      />
      <GalleryGuides
        v-else-if="galleryPhone && galleryGuides && museumId"
        :ctx="ctx"
        :museum-id="museumId"
        :brand="brand"
        :language="language"
        @open="open($event)"
        @back="stack.length > 1 ? back() : go({ kind: 'home' }, true)"
      />
      <!-- The Gallery House web (D-155). -->
      <GalleryWebHome
        v-else-if="galleryWeb && galleryHome && museumId"
        :model="galleryHome"
        :museum-id="museumId"
        :ctx="ctx"
        @open="open($event)"
        @list="go({ kind: 'list', type: $event })"
        @plan="go({ kind: 'plan', floorId: $event })"
      />
      <GalleryWebPlan
        v-else-if="galleryWeb && screen.kind === 'plan' && museumId"
        :ctx="ctx"
        :museum-id="museumId"
        :floor-id="screen.floorId"
        @open="open($event)"
        @home="go({ kind: 'home' }, true)"
      />
      <GalleryWebGuide
        v-else-if="galleryWeb && galleryGuide && museumId"
        :key="galleryGuide.id"
        :ctx="ctx"
        :museum-id="museumId"
        :guide-id="galleryGuide.id"
        :model="galleryGuide.model"
        @open="open($event)"
        @home="go({ kind: 'home' }, true)"
        @guides="go({ kind: 'list', type: 'GUIDE' }, true)"
        @plan="go({ kind: 'plan', floorId: $event ?? planPlace })"
      />
      <GalleryWebExhibit
        v-else-if="galleryWeb && galleryExhibit && museumId"
        :key="galleryExhibit.target?.id"
        :model="galleryExhibit"
        :data="data"
        :language="language"
        :default-language="defaultLanguage"
        :time-zone="timeZone"
        :museum-id="museumId"
        @open="open($event)"
        @home="go({ kind: 'home' }, true)"
        @collection="go({ kind: 'list', type: 'POI' }, true)"
        @plan="go({ kind: 'plan', floorId: $event })"
      />
      <GalleryWebCollection
        v-else-if="galleryWeb && galleryCollection && museumId"
        :ctx="ctx"
        :museum-id="museumId"
        @open="open($event)"
        @home="go({ kind: 'home' }, true)"
        @plan="go({ kind: 'plan', floorId: planPlace })"
      />
      <GalleryWebGuides
        v-else-if="galleryWeb && galleryGuides && museumId"
        :ctx="ctx"
        :museum-id="museumId"
        @open="open($event)"
        @home="go({ kind: 'home' }, true)"
      />

      <!-- Home -->
      <div v-else-if="screen.kind === 'home'" :class="wide ? 'mx-auto max-w-[60em] px-[2em] py-[1.6em]' : 'px-[1.1em] py-[1.1em]'" class="flex flex-col gap-[calc(1.6em*var(--t-space))]">
        <h1 class="text-[1.9em] font-bold [font-family:var(--t-heading)]">{{ brand }}</h1>
        <p v-if="!KINDS.some((k) => idsOf(k.type).length)" class="text-[var(--t-muted)]">{{ t.nothingInMode }}</p>
        <div v-if="tiles" class="grid grid-cols-3 gap-[0.8em]">
          <button
            v-for="k in KINDS"
            :key="k.type"
            type="button"
            class="rounded-[var(--t-radius)] bg-[var(--t-primary)] px-[1em] py-[1.6em] text-start text-[1.1em] font-bold text-[var(--t-on-primary)] [font-family:var(--t-heading)]"
            @click="go({ kind: 'list', type: k.type })"
          >
            {{ k.label }}
          </button>
        </div>
        <section v-if="featured.length">
          <h2 class="mb-[0.6em] text-[0.8em] font-extrabold uppercase tracking-[0.08em] text-[var(--t-accent)]">{{ t.highlights }}</h2>
          <div class="grid gap-[0.8em]" :class="wide ? 'grid-cols-3' : 'grid-cols-1'">
            <button v-for="c in featured.map(card)" :key="c.target.id" type="button" class="card" @click="open(c.target)">
              <img v-if="c.image" :src="c.image" alt="" class="mb-[0.5em] aspect-[16/9] w-full rounded-[calc(var(--t-radius)*0.7)] object-cover" />
              <span class="block font-bold" :class="{ missing: c.titleMissing }">{{ c.title }}</span>
              <span v-if="c.summary" class="block text-[0.85em] text-[var(--t-muted)]" :class="{ missing: c.summary.missing }">{{ c.summary.text }}</span>
            </button>
          </div>
        </section>
        <template v-for="k in KINDS" :key="k.type">
          <section v-if="idsOf(k.type).length">
            <div class="mb-[0.6em] flex items-baseline">
              <h2 class="text-[0.8em] font-extrabold uppercase tracking-[0.08em] text-[var(--t-accent)]">{{ k.label }}</h2>
              <button type="button" class="ml-auto text-[0.8em] font-bold text-[var(--t-accent)]" @click="go({ kind: 'list', type: k.type })">{{ t.seeAll }}</button>
            </div>
            <div class="grid gap-[0.8em]" :class="wide ? 'grid-cols-4' : 'grid-cols-2'">
              <button
                v-for="c in idsOf(k.type).slice(0, wide ? 4 : 2).map((id) => card({ type: k.type, id }))"
                :key="c.target.id"
                type="button"
                class="card"
                @click="open(c.target)"
              >
                <img v-if="c.image" :src="c.image" alt="" class="mb-[0.5em] aspect-[16/9] w-full rounded-[calc(var(--t-radius)*0.7)] object-cover" />
                <span class="block font-bold" :class="{ missing: c.titleMissing }">{{ c.title }}</span>
                <span v-if="c.summary" class="line-clamp-3 block text-[0.85em] text-[var(--t-muted)]" :class="{ missing: c.summary.missing }">{{ c.summary.text }}</span>
              </button>
            </div>
          </section>
        </template>
      </div>

      <!-- A list per kind -->
      <div v-else-if="screen.kind === 'list'" :class="wide ? 'mx-auto max-w-[60em] px-[2em] py-[1.6em]' : 'px-[1.1em] py-[1.1em]'" class="flex flex-col gap-[1em]">
        <h1 v-if="!mobile" class="text-[1.7em] font-extrabold [font-family:var(--t-heading)]">{{ screenTitle }}</h1>
        <p v-if="!idsOf(screen.type).length" class="text-[var(--t-muted)]">{{ t.nothingYet }}</p>
        <div class="grid gap-[0.8em]" :class="wide ? 'grid-cols-3' : 'grid-cols-1'">
          <button
            v-for="c in idsOf(screen.type).map((id) => card({ type: (screen as { type: Kind }).type, id }))"
            :key="c.target.id"
            type="button"
            class="card"
            @click="open(c.target)"
          >
            <img v-if="c.image" :src="c.image" alt="" class="mb-[0.5em] aspect-[16/9] w-full rounded-[calc(var(--t-radius)*0.7)] object-cover" />
            <span class="block font-bold" :class="{ missing: c.titleMissing }">{{ c.title }}</span>
            <span v-if="c.summary" class="line-clamp-3 block text-[0.85em] text-[var(--t-muted)]" :class="{ missing: c.summary.missing }">{{ c.summary.text }}</span>
          </button>
        </div>
      </div>

      <!-- Search -->
      <div v-else-if="screen.kind === 'search'" :class="wide ? 'mx-auto max-w-[48em] px-[2em] py-[1.6em]' : 'px-[1.1em] py-[1.1em]'" class="flex flex-col gap-[1em]">
        <input v-model="query" type="search" :placeholder="t.searchPlaceholder" class="w-full rounded-full border border-[var(--t-border)] bg-[var(--t-bg)] px-[1em] py-[0.6em]" />
        <p v-if="query.trim() && !results.length" class="text-[var(--t-muted)]">{{ t.noResults }}</p>
        <button v-for="c in results" :key="c.target.type + c.target.id" type="button" class="card" @click="open(c.target)">
          <span class="block text-[0.7em] font-bold uppercase tracking-[0.06em] text-[var(--t-muted)]">{{ kindLabel(c.target.type) }}</span>
          <span class="block font-bold" :class="{ missing: c.titleMissing }">{{ c.title }}</span>
        </button>
      </div>

      <!-- The Aegean web pages (D-148). -->
      <template v-else-if="aegeanWeb && region">
        <WebMap v-if="region.view === 'map'" :ctx="ctx" :place-id="region.placeId" :title="region.model.title?.text ?? ''" @open="open($event)" />
        <WebList
          v-else-if="region.view !== 'home'"
          :view="region.view"
          :place-id="region.placeId"
          :ctx="ctx"
          :app-name="brand"
          :photos="regionPhotos"
          @open="open($event)"
          @home="go({ kind: 'home' }, true)"
        />
        <WebRegion
          v-else
          :key="region.placeId"
          :model="region.model"
          :place-id="region.placeId"
          :ctx="ctx"
          :app-name="brand"
          @open="open($event)"
          @navigate="go({ kind: 'region', placeId: region.placeId, view: $event })"
          @home="go({ kind: 'home' }, true)"
        />
      </template>
      <WebPoi
        v-else-if="aegeanWeb && poiPage"
        :key="poiPage.target?.id"
        :model="poiPage"
        :data="data"
        :language="language"
        :default-language="defaultLanguage"
        :time-zone="timeZone"
        :app-name="brand"
        @open="open($event)"
        @map="go({ kind: 'region', placeId: $event, view: 'map' })"
        @home="go({ kind: 'home' }, true)"
      />
      <WebEvent
        v-else-if="aegeanWeb && eventPage"
        :key="eventPage.target?.id"
        :model="eventPage"
        :data="data"
        :language="language"
        :default-language="defaultLanguage"
        :time-zone="timeZone"
        :app-name="brand"
        @open="open($event)"
        @map="go({ kind: 'region', placeId: $event, view: 'map' })"
        @home="go({ kind: 'home' }, true)"
      />
      <WebRoute
        v-else-if="aegeanWeb && routePage"
        :key="routePage.routeId"
        :model="routePage.model"
        :route-id="routePage.routeId"
        :data="data"
        :language="language"
        :default-language="defaultLanguage"
        :time-zone="timeZone"
        :app-name="brand"
        @open="open($event)"
        @home="go({ kind: 'home' }, true)"
      />
      <WebGuide v-else-if="guidePage" :key="guidePage.target?.id" :model="guidePage" :ctx="ctx" :app-name="brand" @open="open($event)" @home="go({ kind: 'home' }, true)" />

      <!-- The screen the app opened on: an editor's live form (D-130). -->
      <RegionScreen
        v-else-if="region"
        :model="region.model"
        :place-id="region.placeId"
        :view="region.view"
        :data="data"
        :language="language"
        :default-language="defaultLanguage"
        :time-zone="timeZone"
        :map-query="mapQuery"
        :home-query="homeQuery"
        @open="open($event)"
        @navigate="go({ kind: 'region', placeId: region.placeId, view: $event })"
      />
      <PoiScreen
        v-else-if="poiPage"
        :key="poiPage.target?.id"
        :model="poiPage"
        :data="data"
        :language="language"
        :default-language="defaultLanguage"
        :time-zone="timeZone"
        @open="open($event)"
        @map="go({ kind: 'region', placeId: $event, view: 'map' })"
      />
      <EventScreen
        v-else-if="eventPage"
        :key="eventPage.target?.id"
        :model="eventPage"
        :data="data"
        :language="language"
        :default-language="defaultLanguage"
        :time-zone="timeZone"
        @open="open($event)"
        @map="go({ kind: 'region', placeId: $event, view: 'map' })"
      />
      <RouteScreen
        v-else-if="routePage"
        ref="routeScreen"
        :key="routePage.routeId"
        :model="routePage.model"
        :route-id="routePage.routeId"
        :data="data"
        :language="language"
        :default-language="defaultLanguage"
        :time-zone="timeZone"
        @open="open($event)"
      />
      <ResourceContent v-else-if="screen.kind === 'start' && start" :model="start" :wide="wide" navigable @open="open($event)" />

      <!-- Detail -->
      <template v-else-if="screen.kind === 'detail'">
        <div v-if="screen.note" class="bg-[#e1f3ea] px-[1.4em] py-[0.5em] text-[0.8em] font-semibold text-[#17643f]">{{ screen.note }}</div>
        <ResourceContent v-if="detail" :model="detail" :wide="wide" navigable @open="open($event)" />
      </template>

      <!-- The Gallery House web footer: the wordmark and the FOOTER links (D-155). -->
      <footer v-if="galleryWeb && screen.kind !== 'plan'" class="mt-[2em] bg-[#030712] text-white">
        <div class="mx-auto flex w-full max-w-[80em] flex-wrap items-center justify-between gap-[1.5em] px-[2em] py-[2.2em]">
          <span class="text-[1.4em] font-semibold [font-family:var(--t-heading)]">{{ brand }}</span>
          <nav v-if="footerEntries.length" class="flex flex-wrap gap-x-[1.8em] gap-y-[0.4em] text-[0.9em] text-white/85">
            <button v-for="e in footerEntries" :key="e.key" type="button" class="hover:text-white" @click="choose(e)">{{ e.label }}</button>
          </nav>
        </div>
      </footer>
    </div>

    <!-- The FOOTER links (`03` §13). -->
    <nav
      v-if="footerEntries.length && !galleryWeb"
      class="flex flex-wrap justify-center gap-x-[1.2em] gap-y-[0.3em] border-t border-[var(--t-border)] px-[1em] py-[0.6em] text-[0.8em] text-[var(--t-muted)]"
    >
      <button v-for="e in footerEntries" :key="e.key" type="button" class="underline underline-offset-2" @click="choose(e)">{{ e.label }}</button>
    </nav>

    <!-- The language switcher in the footer (`04` §11 `languageSwitcher`). -->
    <div v-if="shell.languageSwitcher === 'FOOTER'" class="flex justify-center border-t border-[var(--t-border)] py-[0.5em] text-[0.75em] font-bold uppercase text-[var(--t-muted)]">
      {{ t.language }}: {{ language ?? "—" }} ▾
    </div>

    <!-- On mobile the menu is a bottom bar, unless the shell asks for a burger. -->
    <!-- The Gallery House phone: the design's fixed tabs and the code sheet (D-149). -->
    <GalleryTabBar v-if="galleryPhone" :current="galleryTab" :language="language" @go="galleryGo" @scan="codeOpen = true" />
    <CodeEntry
      v-if="galleryPhone && codeOpen"
      :data="data"
      :language="language"
      :exhibit-ids="museumExhibits"
      @open="codeOpen = false; open($event, t.scanned)"
      @close="codeOpen = false"
    />
    <nav v-else-if="mobile && shell.mobileMenu === 'BOTTOM_BAR' && region?.view !== 'map' && !galleryPhone" class="flex bg-[var(--t-primary)] text-[0.62em] font-semibold text-[var(--t-on-primary)]">
      <button type="button" class="min-w-0 flex-1 truncate px-[0.3em] py-[1em]" :class="screen.kind === 'home' ? 'font-extrabold underline underline-offset-4' : 'opacity-85'" @click="go({ kind: 'home' }, true)">{{ t.home }}</button>
      <button
        v-for="e in entries"
        :key="e.key"
        type="button"
        class="min-w-0 flex-1 truncate px-[0.3em] py-[1em]"
        :class="e.active || openGroup === e.key ? 'font-extrabold underline underline-offset-4' : 'opacity-85'"
        :aria-expanded="e.children.length ? openGroup === e.key : undefined"
        @click="choose(e)"
      >
        {{ e.label }}
      </button>
    </nav>
  </div>
</template>

<style scoped>
/* The Aegean web header's links (D-148): light on the dark bar, the current one white with a lilac underline. */
.web-link {
  color: #c9d1e0;
  padding-bottom: 0.25em;
}
.web-link:hover {
  color: #fff;
}
.web-link.is-current {
  color: #fff;
  font-weight: 700;
  box-shadow: inset 0 -2px 0 #b79cff;
}
.card {
  display: block;
  width: 100%;
  border: 1px solid var(--t-border);
  border-radius: var(--t-radius);
  padding: calc(0.8em * var(--t-space)) calc(0.9em * var(--t-space));
  text-align: start;
  background: var(--t-bg);
}
.card:hover {
  border-color: var(--t-primary);
}
.missing {
  outline: 2px dashed #dc2626;
  outline-offset: 2px;
}
/* An entry of the burger menu: white on the theme's main colour, the current one marked. */
.menu-entry {
  display: block;
  width: 100%;
  border-bottom: 1px solid rgba(255, 255, 255, 0.14);
  padding: 0.95em 1.4em;
  text-align: start;
  font-weight: 600;
}
.menu-entry[aria-current="page"] {
  background: rgba(255, 255, 255, 0.1);
  box-shadow: inset 3px 0 0 currentColor;
}
</style>
