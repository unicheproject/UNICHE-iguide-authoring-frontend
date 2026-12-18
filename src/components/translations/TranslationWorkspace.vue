<script setup lang="ts">
/*
 * The translation overview of App settings → Languages (D-137, D-156): every Resource and media item, how far the
 * default language and one target language have got, and an Open link to the item's own editor. Nothing is edited
 * here; texts are translated in each editor's language tabs.
 */
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { ChevronRight, Search } from "lucide-vue-next";
import { Button } from "@/components/ui/button";
import { statusChipStyle } from "@/lib/format";
import { ApiError } from "@/platform/api";
import { useCurrentProject } from "@/workspace/currentProject";
import {
  editorLocation,
  itemProgress,
  KINDS,
  loadItems,
  type CatalogKind,
  type ItemState,
  type TranslationItem,
} from "@/workspace/translationCatalog";
import { useProjectLanguages } from "@/workspace/useProjectLanguages";

const project = useCurrentProject();
const projectId = computed(() => project.value.id);
const { languages, defaultLanguage, loading: languagesLoading } = useProjectLanguages(projectId);

// Loading -------------------------------------------------------------------------------------------------------

const items = ref<TranslationItem[]>([]);
const loading = ref(true);
const loadError = ref<ApiError | null>(null);
let controller: AbortController | null = null;

async function load() {
  controller?.abort();
  controller = new AbortController();
  loading.value = true;
  loadError.value = null;
  try {
    items.value = await loadItems(projectId.value, defaultLanguage.value, controller.signal);
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") return;
    if (!(e instanceof ApiError)) throw e;
    loadError.value = e;
  } finally {
    loading.value = false;
  }
}
watch([projectId, defaultLanguage], () => {
  if (defaultLanguage.value !== null || !languagesLoading.value) void load();
}, { immediate: true });
onBeforeUnmount(() => controller?.abort());

// Languages -----------------------------------------------------------------------------------------------------

const targets = computed(() => languages.value.filter((l) => !l.isDefault));
const target = ref<string | null>(null);
watch(targets, (list) => {
  if (!target.value || !list.some((l) => l.languageCode === target.value)) target.value = list[0]?.languageCode ?? null;
}, { immediate: true });
const sourceInfo = computed(() => languages.value.find((l) => l.isDefault) ?? null);
const targetInfo = computed(() => languages.value.find((l) => l.languageCode === target.value) ?? null);

// Filters -------------------------------------------------------------------------------------------------------

const kindFilter = ref<"ALL" | CatalogKind>("ALL");
const stateFilter = ref<"ALL" | ItemState>("ALL");
const query = ref("");
const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const live = computed(() => items.value.filter((item) => item.status !== "ARCHIVED"));
const stateOf = (item: TranslationItem): ItemState | null => (target.value ? itemProgress(item, target.value).state : null);
const matchesQuery = (item: TranslationItem) => {
  const q = normalize(query.value.trim());
  return !q || normalize(item.title).includes(q);
};

/** The tiles count within the chosen kind, the chips within the chosen state: each filter shows what the other leaves. */
const inKind = computed(() => live.value.filter((i) => matchesQuery(i) && (kindFilter.value === "ALL" || i.kind === kindFilter.value)));
const inState = computed(() => live.value.filter((i) => matchesQuery(i) && (stateFilter.value === "ALL" || stateOf(i) === stateFilter.value)));
const rows = computed(() => inKind.value.filter((i) => stateFilter.value === "ALL" || stateOf(i) === stateFilter.value));

const STATE_LABEL: Record<ItemState, string> = { missing: "Missing", partial: "Partial", complete: "Translated" };
const STATE_DOT: Record<ItemState, string> = { missing: "bg-[#c0392b]", partial: "bg-[#e0a030]", complete: "bg-[#0f9d6e]" };
const STATE_BADGE: Record<ItemState, string> = {
  missing: "bg-[rgba(192,24,94,0.1)] text-[#b0164f]",
  partial: "bg-[rgba(224,160,48,0.16)] text-[#855400]",
  complete: "bg-[rgba(15,122,110,0.1)] text-[#0c6d62]",
};
const tiles = computed(() => [
  { key: "ALL" as const, label: "All items", count: inKind.value.length, dot: "bg-gray-400" },
  ...(["missing", "partial", "complete"] as const).map((state) => ({
    key: state,
    label: STATE_LABEL[state],
    count: inKind.value.filter((i) => stateOf(i) === state).length,
    dot: STATE_DOT[state],
  })),
]);
const chips = computed(() => [
  { kind: "ALL" as const, label: "All", count: inState.value.length },
  ...KINDS.map((k) => ({ kind: k.kind, label: k.label, count: inState.value.filter((i) => i.kind === k.kind).length })),
]);
const kindLabel = (kind: CatalogKind) => KINDS.find((k) => k.kind === kind)!.label;

function sourceProgress(item: TranslationItem) {
  const p = sourceInfo.value ? itemProgress(item, sourceInfo.value.languageCode) : { filled: 0, total: 0 };
  return { ...p, percent: p.total ? Math.round((p.filled / p.total) * 100) : 0 };
}
</script>

<template>
  <section aria-labelledby="translations-heading" class="flex min-h-0 flex-col">
    <div class="mb-3 flex flex-wrap items-end gap-3">
      <div class="min-w-0 flex-1">
        <h2 id="translations-heading" class="text-base font-bold">Translations</h2>
        <p class="text-xs text-muted-foreground">
          Every resource and media item and how far each language has got. Open an item to translate it on its own page.
        </p>
      </div>
      <template v-if="targets.length">
        <label class="flex items-center gap-2 text-xs text-muted-foreground">
          <span v-if="sourceInfo">{{ sourceInfo.displayName }} <span aria-hidden="true">→</span></span>
          <span class="sr-only">Show the translation into</span>
          <select v-model="target" class="rounded-lg border-[1.5px] bg-card px-2.5 py-1.5 text-sm text-foreground">
            <option v-for="l in targets" :key="l.languageCode" :value="l.languageCode">{{ l.displayName }} ({{ l.languageCode }})</option>
          </select>
        </label>
        <div class="relative">
          <Search class="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            v-model="query"
            type="search"
            aria-label="Search titles"
            placeholder="Search titles"
            class="min-w-[12.5rem] rounded-lg border-[1.5px] bg-card py-1.5 pl-8 pr-3 text-sm focus:border-primary focus:outline-none"
          />
        </div>
      </template>
    </div>

    <div v-if="!languagesLoading && !targets.length" class="max-w-[40rem] rounded-lg border bg-card px-4 py-4 text-sm text-gray-700">
      The Project has only one language. Add a language above to translate into it.
    </div>

    <div v-else-if="loadError" role="alert" class="max-w-[40rem] rounded-lg border border-l-[3px] border-l-destructive bg-card px-4 py-4">
      <strong class="block text-sm font-bold text-destructive">The resources could not be loaded</strong>
      <p class="mt-1 text-sm text-gray-700">{{ loadError.message }}</p>
      <p v-if="loadError.requestId" class="mt-1 font-mono text-xs text-muted-foreground">Request id {{ loadError.requestId }}</p>
      <Button variant="outline" size="sm" class="mt-3" @click="load">Try again</Button>
    </div>

    <template v-else>
      <!-- State tiles -->
      <div class="mb-3 grid grid-cols-2 gap-2.5 lg:grid-cols-4" role="group" :aria-label="`Filter by state in ${targetInfo?.displayName ?? 'the target language'}`">
        <button
          v-for="tile in tiles"
          :key="tile.key"
          type="button"
          class="flex items-center gap-2.5 rounded-lg border-[1.5px] bg-card px-4 py-3 text-left"
          :class="stateFilter === tile.key ? 'border-primary' : 'border-border hover:border-gray-300'"
          :aria-pressed="stateFilter === tile.key"
          @click="stateFilter = tile.key"
        >
          <span class="h-2 w-2 flex-none rounded-full" :class="tile.dot" aria-hidden="true"></span>
          <span class="flex-1 text-xs font-semibold text-gray-700">{{ tile.label }}</span>
          <span class="text-lg font-bold tabular-nums">{{ loading ? "–" : tile.count }}</span>
        </button>
      </div>

      <!-- Kind chips -->
      <div class="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Filter by kind">
        <button
          v-for="chip in chips"
          :key="chip.kind"
          type="button"
          class="rounded-full border px-3 py-1.5 text-xs font-semibold"
          :class="kindFilter === chip.kind ? 'border-foreground bg-foreground text-white' : 'bg-card text-gray-700'"
          :aria-pressed="kindFilter === chip.kind"
          @click="kindFilter = chip.kind"
        >
          {{ chip.label }}
          <span class="ml-0.5 text-2xs" :class="kindFilter === chip.kind ? 'text-white/70' : 'text-muted-foreground'">{{ loading ? "" : chip.count }}</span>
        </button>
      </div>

      <!-- Table -->
      <section class="min-h-[16rem] flex-1 overflow-hidden rounded-lg border bg-card" aria-labelledby="matrix-heading">
        <h3 id="matrix-heading" class="sr-only">Translation state by item</h3>
        <div v-if="loading" class="animate-skeleton" role="status" aria-busy="true" aria-label="Loading resources">
          <div v-for="n in 5" :key="n" class="border-b border-gray-100 px-4 py-4"><div class="h-[0.8125rem] w-1/2 rounded bg-[#e2e3e7]"></div></div>
        </div>
        <p v-else-if="!rows.length" class="px-4 py-6 text-sm text-muted-foreground">
          {{ live.length ? "No item matches the filters." : "There is no content to translate yet." }}
        </p>
        <div v-else class="h-full overflow-auto">
          <table class="w-full border-collapse text-sm">
            <thead class="sticky top-0 z-[1] bg-muted">
              <tr class="text-2xs font-bold uppercase tracking-[0.07em] text-muted-foreground">
                <th scope="col" class="px-4 py-2.5 text-left">Resource</th>
                <th scope="col" class="px-3 py-2.5 text-left">Type</th>
                <th scope="col" class="px-3 py-2.5 text-left">Status</th>
                <th scope="col" class="px-3 py-2.5 text-left">{{ sourceInfo?.displayName }}<span class="sr-only"> (default)</span></th>
                <th scope="col" class="px-3 py-2.5 text-left">{{ targetInfo?.displayName }}</th>
                <th scope="col" class="px-4 py-2.5"><span class="sr-only">Open</span></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in rows" :key="`${item.kind}:${item.id}`" class="group border-t border-gray-100 hover:bg-muted/50">
                <th scope="row" class="px-4 py-2.5 text-left font-semibold">
                  {{ item.title }}
                  <span
                    v-if="item.hasWorkingCopy"
                    class="ml-1.5 rounded-full px-1.5 py-px text-2xs font-bold uppercase tracking-[0.07em]"
                    :style="statusChipStyle('PENDING')"
                  >Pending changes</span>
                </th>
                <td class="px-3 py-2.5 text-xs text-muted-foreground">{{ kindLabel(item.kind) }}</td>
                <td class="px-3 py-2.5">
                  <span class="rounded px-1.5 py-0.5 text-2xs font-bold uppercase tracking-[0.07em]" :style="statusChipStyle(item.status)">{{ item.status }}</span>
                </td>
                <td class="px-3 py-2.5">
                  <div class="w-[5.5rem] text-2xs text-gray-700">{{ sourceProgress(item).filled }} of {{ sourceProgress(item).total }}</div>
                  <div class="mt-1 h-1 w-[5.5rem] overflow-hidden rounded-full bg-gray-200" aria-hidden="true">
                    <div class="h-full rounded-full bg-primary/70" :style="{ width: `${sourceProgress(item).percent}%` }"></div>
                  </div>
                </td>
                <td class="px-3 py-2.5">
                  <span v-if="stateOf(item)" class="rounded-full px-2 py-0.5 text-2xs font-bold" :class="STATE_BADGE[stateOf(item)!]">
                    {{ STATE_LABEL[stateOf(item)!] }}
                  </span>
                </td>
                <td class="px-4 py-2.5 text-right">
                  <RouterLink
                    :to="editorLocation(project.id, item)"
                    class="inline-flex items-center gap-0.5 text-xs font-semibold text-muted-foreground no-underline hover:text-primary hover:no-underline group-hover:text-primary"
                    :aria-label="`Open ${item.title}`"
                  >
                    Open<ChevronRight class="h-3.5 w-3.5" aria-hidden="true" />
                  </RouterLink>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </section>
</template>
