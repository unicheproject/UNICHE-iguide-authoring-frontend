# GAPS

Deliberate or found incompleteness, measured against the specs baseline (AGENTS.md §3). Ids are never
reused. A closed gap keeps its entry with the closing evidence and date.

Found 2026-10-02 by the bootstrap session (install, typecheck, build, dev server, code inspection,
prototype inventory).

## Open

### G-047 — Exhibits have no material or period

- Found 2026-12-14 (D-153): the Gallery House collection (owner design) filters exhibits by material ("Μάρμαρο",
  "Πηλός") and shows each one's material and period ("Μάρμαρο · 6ος αι. π.Χ."). A Point of Interest (`03`) has a
  Category and no such fields.
- Consequence: the second chip row filters by Category, and the card leaves out the material and period line. The
  exhibit page (D-154) leaves them out of its line and its details.
- Wanted: an owner decision on material and period for indoor points of interest (fields, or a second
  classification), then the spec, the backend and the POI editor.

### G-046 — Guides have no audience

- Found 2026-12-14 (D-151): the Gallery House guides list (owner design) puts each guide's audience ("Για όλους",
  "Μαθητές 8–12") before its time. A Guide (`03`) has a title, a summary and an estimated reading time, no audience.
- Consequence: the card's line shows the time alone.
- Wanted: an owner decision on a translatable audience on a Guide, then the spec, the backend and the guide editor.

### G-045 — Floor plans have no room shapes or service points

- Found 2026-12-14 (D-150): the Gallery House floor plan (owner design) draws each room as an area to tap, and shows
  service points (information, shop, lift) under a "Υπηρεσίες" chip. A Floor Plan (`03` §8) is an image with points
  (POI or PLACE positions); it has no room outlines, and the content has no kind of point for services.
- Consequence: a room is chosen from the list (or at its point, when the room is placed on the plan), and its
  exhibits then stand out; the "Υπηρεσίες" chip is left out.
- Wanted: an owner decision on room outlines on a Floor Plan and on service points (for example a POI kind or a
  Category), then the spec, the backend and the plan editor.

### G-044 — No opening hours

- Found 2026-12-14 (D-149): the Gallery House phone home (owner design) shows "Ανοιχτά σήμερα 10:00–17:00", and the
  owner asked to add opening hours. No Place field and no backend endpoint holds them; the specs leave them to Custom
  Entries, which do not exist yet (QUESTIONS.md Q-013).
- Consequence: the home leaves the line out; editors cannot enter opening hours.
- Closed by: an answer to Q-013, then the backend's contract (a contract change lands in the backend first) and a
  CMS slice that syncs it, edits the hours on an indoor Place and shows the line.

### G-043 — Launch: status history and Deployment Packages

- Found (D-133, 2026-12-09): Launch (`12` §3) shows the status history and the Deployment Packages as "not available
  yet". The backend records no `APPLICATION_ACTIVATED` / `APPLICATION_DEACTIVATED` Audit Events (backend G-023, G-038)
  and has no `deployment-packages` endpoints (backend Milestone 11, the builder open in `09` §1).
- Consequence: the author cannot see who changed the status or when, and cannot request, poll or download a package
  (`12` §4 "Request and download a Deployment Package").
- Closed by: backend Milestones 7 and 11, then the C6 slice.

### G-042 — Pages: what the Page builder does not do yet

- Found 2026-12-08 (D-127, backend D-049):
  - the menu preview (Navigation screen, Preview section) labels a PAGE item by its own label only, without the
    Page's title as fallback, and the stand-in app has no Page screen to open (G-020);
  - the Translation workspace and MuseMind translation do not list Page titles or section texts;
  - sections cannot be dragged, only moved with the arrow buttons;
  - Templates create no initial Pages (backend G-038, G-040), so a new Project starts with none.
- Wanted: those slices, and the backend's runtime manifest for a real Page screen.

### G-041 — Styles carry no capabilities of their own

- Found 2026-12-04 (D-124): the owner's "Template Range" board describes nine applications, one per style, each with
  its own navigation shape, triggers and entities in use. The backend has three Templates (museum, outdoor trail,
  multi-region) and nine style presets that are looks only, usable with any Template; the CMS therefore shows
  capabilities per Template and nothing per style.
- Wanted: an owner decision on whether the nine become Templates (or Template variants) with their own capabilities,
  shells and navigation; then the backend Templates, and the style cards can say what each builds.

### G-040 — Style presets carry no "best for" text

- Found 2026-12-02 (D-116): the backend's style presets (`style-presets/*.json`) have a name and a one-line
  description only; the CMS keeps what each one suits, and why, in `workspace/styleGuide.ts`, in English.
- Wanted: the presets carry a translated `bestFor` and `why` (and a group), so the CMS shows them in the author's
  language and new presets need no CMS change.

### G-039 — An area with an attached map or floor plan cannot be deactivated or archived

- Found 2026-12-02 (D-115): the backend counts a non-archived map or floor plan whose `placeId` is the Place as a
  reference (`RESOURCE_IN_USE`, backend D-019), so an area's own plan or map blocks its deactivation and archival.
- Wanted: the backend treats the area's own map or floor plan as part of it (deactivating or archiving them with it),
  or stops counting the link as use.
- Workaround: "Remove floor plan" / "Remove map" first.

### G-038 — The museum Template declares geographic maps

- Found 2026-12-02: backend `templates/museum-multi-surface.v1.json` declares both `MAPS` and `FLOOR_PLANS`, so a
  museum Project gets geographic maps as well, and the CMS, which follows the capabilities (D-106), offers them.
  The owner wants a museum to work with floor plans only, an outdoor trail with maps only (as
  `outdoor-trail.v1.json` already is), and a multi-region network with both.
- Spec: `04` §5 (a changed Template is a new version), §6; QUESTIONS.md Q-011.
- Consequence: the CMS no longer depends on it, since it takes the kind of Project from the Template key (D-108);
  but the manifest still offers `MAPS` to a museum's visitor app until the Template changes.
- Closed by: a backend slice adding `museum-multi-surface` v2 without `MAPS` (backend repository).
- Note 2026-12-02: no longer affects the CMS, which offers every kind of area in every Project (D-113).

### G-001 — Hand-written API types and resource clients

- Found: every module in `src/platform/` except `auth.ts` and `config.ts` declares its own request and
  response types and paths (`catalogue.ts`, `authorization.ts`, `assets.ts`, `places.ts`, `pois.ts`,
  `routes.ts`, `guides.ts`, `events.ts`, `categories.ts`, `maps.ts`, `floorPlans.ts`, `languages.ts`,
  `references.ts`).
- Spec: AGENTS.md §7.
- Consequence: drift from the backend goes unnoticed until runtime.
- Closed by: C0b for the C0 endpoints, then each C-step slice for its modules.

### G-002 — No contract copy, generator, or drift check

- Found: no `api/`, no generator, no `api-sync`. The backend has no committed contract yet (backend G-004).
- Closed by: C0b after backend M0a.

### G-004 — Paths and fields differ from the backend contract

- Found: the CMS calls `/organisations/...` and `GET /organisations/{orgId}`; the backend exposes
  `/organizations/...` and has no single-organization read; the CMS reads `orgId` and `toolSlug`, the
  backend returns `organizationId` and no tool. Organization names need `GET /api/v1/organizations`
  (backend G-021, M1c).
- Consequence: the picker and creation fail against the real backend.
- Interim 2026-10-14 (owner request): `src/platform/catalogue.ts` calls `/organizations/...` and maps
  `ProjectResponse` onto `Project`; the picker shows `Organisation <id prefix>` instead of names and no
  dates, and lists Projects of every tool until backend M1c. The mapping is hand-written and goes with C0c.
- 2026-11-03: names and dates closed: the picker reads `GET /api/v1/organizations` and the Project dates the
  backend now relays (D-044, backend G-021 closed). The mapping stays hand-written until C0c.
- Interim 2026-10-14 (owner request): `src/platform/places.ts` reads the backend's paged Place list,
  maps `environment` to `setting`, and emulates `spatial-link` over the map and floor plan `placeId`
  (backend D-018), which works only while that map or plan is DRAFT. `maps.ts` and `floorPlans.ts` read paged
  lists, translate `visibility`/`visitorFilterEnabled`, and sync placements and positions through their
  child endpoints; floor plans have no connections (removed from the spec, D-028). Assets, POIs, Routes, and Categories lists
  read as empty on the map and place screens until the backend serves them (`emptyIfMissing`).
- Interim 2026-10-14: `src/platform/pois.ts` reads the paged POI list and fills `categoryId` and `media`
  from their bindings (backend D-020, D-024, D-025). SEO texts were dropped from the editors on 2026-10-27:
  the spec has none (D-028).
- Interim 2026-10-15: `src/platform/routes.ts` reads the paged Route list, maps `travelMode`/`mode` and
  `HARD`/`DEMANDING`, and saves stops through the backend's `.../stops` child endpoints after the Route
  `PUT` (backend D-021). Optional stops and SEO texts were dropped from the editor on 2026-10-27: the
  spec removed them (D-028).
- Interim 2026-10-15: `src/platform/guides.ts` bridged the guide editor onto the backend's block model
  (backend D-022). Since 2026-10-27 the editor works on the blocks themselves, TEXT and REFERENCE
  interleaved with captions (D-031). Closed on the backend 2026-10-30 (backend D-038):
  readiness warns for every TEXT block and every caption the default language has, and an image-only TEXT
  block counts, in the CMS's completeness too. Still open: Page references are refused until Pages exist (M6).
- Interim 2026-10-15: `src/platform/events.ts` reads the paged Event list and saves occurrences through
  the backend's `.../occurrences` child endpoints after the Event `PUT` (backend D-023); media are bindings
  since backend D-025. Times stay in the browser's timezone until the Project has one (backend M2), and the
  occurrences card says so (to-do A36, 2026-10-27).
- Interim 2026-10-15: Categories are live (backend D-024). `categories.ts` reads the paged list and
  `setResourceCategory` saves a POI's or Route's Category through `.../{kind}/{id}/categories` after its
  `PUT`; `pois.ts` and `routes.ts` read it from `categoryIds`; `maps.ts` splits hidden Categories into
  `visibility.POI` and `visibility.ROUTE` by each Category's scope.
- Interim 2026-10-16: Assets and media are live (backend D-025). `assets.ts` pages the Asset list, reads
  limits from `GET /upload-limits`, and `syncMedia` saves a POI's, Route's, Guide's, or Event's media
  through `.../{kind}/{id}/resource-assets` (and `:order`) after its `PUT`, reporting a refused binding
  at `media[i]`; the four adapters read `media` from the response and no longer refuse it. `guides.ts`
  maps story `image` blocks onto the backend's `asset` nodes, whose INLINE bindings the backend derives.
  `emptyIfMissing` is gone: every collection the CMS reads now exists.
- Interim 2026-10-19: the POI editor's "How visitors reach it" card reads `.../triggers` by target and
  `syncPoiTriggers` (`platform/triggers.ts`) saves it before the POI: new rows are created and
  activated, changed rows updated, removed rows archived (backend D-026). The QR image is not offered
  (backend G-033). Since 2026-10-22 the POI list shows the triggers as chips under the slug, or "No trigger, only
  reachable by browsing" (`12` §3), from one `GET .../triggers` per list load.
- Interim 2026-10-22 (D-018, backend D-028): `syncTriggers` and `listTargetTriggers` take the target kind; the
  Place, Route, Guide, and Event editors have the card and their lists show the chips (without the "No trigger"
  text, which `12` §3 asks of POIs only).
- Closed by: C0c on the generated client.

### G-005 — Calls to endpoints outside `07` §14

- Found: `assets/limits` (spec: `GET /api/v1/upload-limits`), `places/{id}/spatial-link`,
  `assets/{id}/usages` (spec: `references`), `assets/{id}/file`, `assets/{id}/download`.
- Interim 2026-10-16: limits come from `GET /upload-limits`; the backend serves `usages`, `file`, and
  `download` as recorded deviations (backend D-025, spec-change-request Q-014).
- Consequence: C2 and C3 editors cannot work against a spec-conformant backend.
- Closed by: the C2 and C3 slices aligning on the generated client, or backend spec-change-requests where a
  path is genuinely needed.

### G-006 — Error parsing does not follow RFC 7807 as specified

- Found: `src/platform/api.ts` reads `details: string[]` ("path: message"); the spec envelope carries
  `errors: [{path, code, message}]` (`07` §15). `requestId` falls back to the header correctly.
- Closed by: C0c, with a test per error shape.
- Closed 2026-10-26 in code (D-025): problem details read with `code`, URN `type`, `detail`, structured
  `fieldErrors`, and `X-UNICHE-Request-Id`; `vue-tsc -b` and `pnpm run build` green. The per-shape tests wait for a
  test runner (G-013).

### G-007 — No Working Copy flow

- Found: no editor calls `working-copy`, `working-copy:apply`, or shows the pending banner's actions
  against the API; saves of `ACTIVE` Resources would go to the live row.
- Spec: `03` §1, `12` §3 Resource editors, §4 Edit an ACTIVE Resource, specs `CLAUDE.md` inv. 9.
- Interim 2026-10-21 (owner request, D-016): the eight content editors save an ACTIVE Resource into its
  working copy, apply, discard, and resolve an apply conflict field by field, on backend D-027; lists show
  "Pending changes". `vue-tsc` and `vite build` green; no Playwright test and no run against the live realm
  yet. Not covered: browser-storage autosave (`12` §5), the last editor's name (backend G-034), Assets.
- Closed by: Playwright tests per `12` §4 against the backend.

### G-008 — C0 and C1 screens differ from `12`

- Found: the picker is a page (`HomeView.vue`), not a header popover; Project creation stops after step 1
  (no Template, style, languages, surfaces, `POST /initialize`, or resume); the Dashboard shows only
  Catalogue details.
- Spec: `12` §3 Project picker and Dashboard, §4 Create a Project.
- Closed by: C0c (picker, step 1), C0e (Dashboard shell), C1a (steps 2–3, resume).
- 2026-11-04: steps 2–3 and resume done (D-045). Still open: the picker is a page, not a header popover; it reads
  each Project for its initialization state because the listing carries none (backend Q-020).

### G-009 — Stub screens

- Found: `SectionView.vue` renders "Not available yet" for Overview, App settings (Appearance,
  Surfaces, Features), Pages, Navigation, Translations, Preview, Launch, and Audit log. The Navigation
  subtitle in `src/workspace/sections.ts` copies the prototype's per-surface menus (DECISIONS.md D-004 P1)
  and the Preview subtitle says "unpublished".
- Interim 2026-10-19: Preview has its own screen, a stand-in app (D-015, G-020).
- Interim 2026-10-23: Translations has its own screen, the Translation workspace (D-021).
- Interim 2026-10-26: MuseMind translation, AI markers, and "mark reviewed" work against the backend's mock gateway
  (D-026, backend D-035), for stops, the Guide story, and media items too (D-027, backend D-036). Still open: the real gateway (backend G-037, M13); citations are shown as the backend
  passes them through (a string, or an object with a title and a link; a link opens in a new tab), since their shape
  is open in `09` §16; the AI markers are missing in the Resource editors' language tabs.
- Interim 2026-10-16 (owner request): the Overview has its own screen (`OverviewView.vue`) with live
  content counts (active and draft per kind, from `?size=1&status=` on each list, `platform/overview.ts`)
  and the Project languages; its Pages, Navigation, Theme, Preview, and Launch parts show their place with
  "Not available yet", since the backend has none of them (backend M2, M6, M8).
- 2026-11-11: Navigation has its own screen, the menu editor (D-055, backend D-046); the Overview's Navigation step
  shows the item counts and links there. Pages stay "Not available yet".
- 2026-12-08: App settings → Appearance and Features have their own screens (D-126); every App settings tab is now a
  screen.
- 2026-12-08: Pages has its own screens, the list and the Page builder (D-127, backend D-049); open parts in G-042.
- 2026-12-09: the Overview after the owner's redesign shows a status per step from the readiness report (D-128); only
  the go-live action itself is missing (backend G-038).
- 2026-12-09: the Overview screen is removed at the owner's request (D-134); it no longer waits for anything.
- 2026-12-09: Launch has its own screen with readiness and the Application status transitions (D-133, backend D-050);
  its status history and Deployment Packages are open in G-043.
- Closed by: C1 (App settings), C4 (Pages, Navigation), C5 (Overview, Translations, Preview, Launch), C6
  (Audit log).

### G-011 — No lint or format tooling

- Note 2026-11-10: Vite+ (D-067) brings oxlint and oxfmt, not switched on; the tool choice is Q-007.
- Closed by: C0d (`make lint` green in CI).

### G-012 — No accessibility check

- Spec: `14` §1, §4; AGENTS.md §8.
- 2026-11-02: one scripted axe run over every Content screen came out clean (TRACEABILITY F10, D-043); the script is
  not in the repository and does not measure gradients, so the gap stays open.
- 2026-11-10: axe runs in the repository's Playwright tests on the Content lists, their create dialogs, and the
  Place editor's states (D-051, TRACEABILITY F16); since D-052 also the picker, Overview, Languages, Surfaces,
  Translations, Preview, and every loading state (F17); since D-053 and D-054 gradient text contrast, 200% zoom,
  320 px reflow, and the heading outline of the Content screens (F18). Open: a screen-reader pass by ear, CI.
- Closed by: C0c (first axe tests) and C0d (`make a11y` in CI).

### G-013 — No tests

- Found: no Vitest or Playwright configuration, no test files.
- 2026-11-02: a scripted Playwright run against the `dev/` stand-ins covered the Content flows (TRACEABILITY F9); its
  scripts can seed the first tests here.
- 2026-11-10: the first Playwright tests are in `e2e/` (D-051): sign-in, the Content lists, the Place editor's
  lifecycle, media upload, the Place map link. Open: no Vitest unit tests, the other editors, CI (G-014).
- Closed by: C0a (first Playwright sign-in test), C0d (`make test` in CI).

### G-014 — No CI

- Closed by: C0b (contract drift job) and C0d (full pipeline).

### G-016 — Public OpenStreetMap tiles and Nominatim

- Found: `GeoMapCanvas.vue` and `src/platform/maps.ts` use the public services, which forbid production
  use.
- Spec: `09` §22 (open).
- Closed by: the production tile and geocoding decision, moved behind configuration.

### G-017 — Authorization view field names depend on the backend

- Found: the CMS reads `managedOrganisations` (Catalogue spelling); the backend currently renames it to
  `managedOrganizations` (backend G-007), so "Create Project" stays hidden.
- Closed by: backend M1a passthrough, then C0c on the generated type.

### G-019 — README is the Vite template

- Found: `README.md` describes the Vue + Vite template only.
- Closed by: the status pointer (bootstrap) and a project README with C0a.

### G-021 — The QR image encodes the CMS stand-in, not the visitor app

- Found 2026-10-22: the QR images of the trigger card (D-019) are drawn by the CMS and encode
  `/projects/{id}/app-preview?t={code}`, the CMS's stand-in visitor app, instead of the app's absolute URL from
  the backend's `qr.png` (`11` §9). They open only for signed-in authors on a device that reaches the CMS, and
  must not be printed for visitors.
- Spec: `03` §14, `11` §9, `12` §4 Generate a QR code.
- Narrowed 2026-10-22 (D-020): once App settings → Surfaces gives the enabled WEB surface a public web address,
  the card shows the backend's `qr.png` and runtime URL; the stand-in remains only for Projects without one.
- Closed by: every Project having an address (a platform-hosted default, `09` §17) or the stand-in removed.

### G-020 — The editors' preview is a stand-in

- Found 2026-10-19: the "Preview" panel of the resource editors is drawn by the CMS (DECISIONS.md D-014),
  not the web runtime; it has no Project theme, no enabled-surface list, no Navigation or shell from the
  Template, and no fire-trigger control; it renders the editor's form, not `manifest?preview=true`.
- Spec: `12` §3 Resource editors, Preview; `11` §2.
- Also 2026-10-19: Visitor app → Preview is the same kind of stand-in, navigable (DECISIONS.md D-015):
  a default menu instead of the Navigation, no Pages, no theme or surfaces, data from the authoring
  endpoints instead of `manifest?preview=true`, no `contentRevision` line.
- 2026-11-11 (D-055): the Preview screens draw the Project's main menu and footer links once the main menu has
  items; the Resource editors' small preview keeps its default menu.
- Closed by: C5, embedding the runtime build once it and the backend preview API (backend M8) exist.

## Closed

### G-015 — No container image

- Found: no Dockerfile or nginx configuration; `10` §6 lists a `cms` nginx service, which the backend
  compose adds as a profile once this repository ships an image (backend D-010).
- Closed 2026-11-10 (D-068, TRACEABILITY.md F28, F29): `Dockerfile` builds with Vite+ and serves `dist/` with
  unprivileged nginx; `docker/docker-entrypoint.sh` writes `config.js` from the environment at start. The
  backend compose `cms` profile is not added yet (backend repository).

### G-022 — Translation workspace reads the removed `story` field

- Found 2026-11-10 (TRACEABILITY.md F22): `vue-tsc -b` fails with 8 errors in `src/views/workspace/TranslationsView.vue`, which still
  reads `item.story`; commit `3edf030` replaced `story` with `blocks` in `src/workspace/translationCatalog.ts`.
- Closed 2026-11-10 (TRACEABILITY.md F25): the workspace lists every story block as D-031 says, a TEXT block
  through the text editor and a REFERENCE block through its caption, and saves each changed block through
  its own endpoint; `vue-tsc -b` and `pnpm run build` green, not run against the backend.

### G-010 — Two lockfiles, npm one out of sync

- Found 2026-10-02: `npm ci` fails ("Missing: leaflet@1.9.4 … from lock file").
- Closed 2026-11-10 (D-067): `package-lock.json` removed; installs run `vp install --frozen-lockfile`
  from `pnpm-lock.yaml`.

### G-003 — Configuration points at the MuseotekBox backend

- Found: `.env.example` `VITE_API_BASE_URL=http://localhost:8080/museotekbox/api/v1`;
  `dev/docker-compose.yml` `TOOL_SLUG: museotekbox`.
- Consequence: a fresh setup calls a path the iGuide backend does not serve (`/iguide` context path).
- Closed 2026-10-08 (C0a, configuration part): `.env.example` points at
  `http://localhost:8080/iguide/api/v1`, matching backend `server.servlet.context-path=/iguide`.

### G-018 — `dev/` stand-ins out of date

- Found: `dev/README.md` asks the backend for `ASSETS_S3_*` settings it does not read yet; the mock
  Catalogue uses tool slug `museotekbox`.
- Closed 2026-10-08 (C0a, configuration part): the mock and `dev/docker-compose.yml` use tool slug
  `iguide` (backend `uniche.tool.slug` default); `dev/README.md` lists only the backend settings in its
  current `application.properties`.
