# PLAN

Specs baseline: see AGENTS.md §3. Acceptance for every step is `08` §Companion repositories: the screens
of `12` for that step exist against the real backend and pass the checks of `14`. Every item also keeps
`make typecheck` and `make build` green.

Goal (DECISIONS.md D-009, backend D-015): sign-in, picker, and Project creation work end to end on a dev
box against the live Keycloak and Catalogue through the backend. Backend counterpart:
`../uniche_iguide_backend/PLAN.md` M0a, M1a, M1c.

## Now

### C0a — Dev-box platform wiring and sign-in against the live realm

- Outcome: a fresh clone signs in to the live realm with `iguide-web` and reaches the backend on the dev
  box with the documented configuration.
- Spec refs: `02` §1, `07` §15, `12` §6 (session expired), specs `CLAUDE.md` inv. 3, 17.
- Closes: G-019 (README pointer only); G-003 and G-018 are closed by the configuration below.
- Depends on: nothing; the backend runs as in its QUICKSTART.md.
- Non-goals: the picker data and the generated client (C0b, C0c).
- Acceptance:
  - `.env.example` points at `http://localhost:8080/iguide/api/v1`; the dev stand-ins use tool slug
    `iguide`; `dev/README.md` matches the backend's current properties (done);
  - a Playwright test signs in through the live realm with a test user, lands authenticated, and the
    token carries `aud` `uniche-platform` and `azp` `iguide-web`;
  - a reload keeps the session through `check-sso` without a login page;
  - with a value missing from the configuration the CMS shows the configuration error, not a blank page;
  - a forced `401` from the API triggers one refresh and one retry, then the login redirect.

### C0b — API contract sync and generated client

- Outcome: `make api-sync` copies the backend contract, records its commit, and regenerates the client;
  CI fails on drift.
- Spec refs: AGENTS.md §7; DECISIONS.md D-005; backend D-004.
- Closes: G-002, part of G-001, G-014.
- Depends on: backend M0a (committed `openapi/openapi.yaml`).
- Non-goals: rewriting the content editors (C2, C3 slices).
- Acceptance:
  - `api/openapi.yaml` and `api/SOURCE` exist; `make api-sync` reproduces them from the backend;
  - `src/api/generated/` is produced by openapi-typescript and used through openapi-fetch with the auth
    and problem-details middleware;
  - a CI job regenerates and fails on a diff; `make typecheck` and `make build` stay green.

### C0c — C0 screens against the real backend

- Outcome: picker popover, Project creation step 1, Project open, and the error states work against the
  backend and the live Catalogue.
- Spec refs: `12` §3 (Project picker, Dashboard shell), §4 (Create a Project step 1, Manage members),
  §5, §6, §7; `14` §4; `02` §10, §11.
- Closes: G-004, G-006, G-008 (picker and create step 1), G-017.
- Depends on: C0b; backend M0a, M1a, M1c.
- Non-goals: initialization steps 2–3 and resume (C1a, needs backend M2); deleted Projects and restore
  (backend D-011).
- Acceptance, each with a Playwright test against the dev box:
  - the picker lists the caller's organizations by name and only `iguide` Projects; creation is offered
    only for a managed organization;
  - creation step 1 creates the Project in the Catalogue; a duplicate slug shows the field error from the
    problem details; the slug follows the name until edited;
  - opening a Project of another tool or without access shows the not-found state; `502`, `503`, `504`
    show "the UNICHE platform is not reachable" with the `requestId`; `403` shows access denied;
  - "Manage members" links to the Catalogue interface;
  - axe reports no WCAG 2.1 AA violation on the picker, the creation page, and each error state.

### Owner-instructed interim screens (outside the C order)

- 2026-10-16: Visitor app Overview with live content counts and languages (removed 2026-12-09 at the owner's
  request, DECISIONS.md D-134).
- 2026-12-09: Visitor app → Launch: three-step strip, readiness with links (warnings six at a time), the Application
  status with the transitions `03` §2 allows and their gates (D-133, backend D-050); history and packages in G-043.
- 2026-10-19: "Preview" beside Save in the Place, POI, Route, Guide, and Event editors, a CMS-drawn
  stand-in from the live form until the runtime can be embedded (DECISIONS.md D-014, GAPS.md G-020).
- 2026-10-19: Visitor app → Preview as a navigable stand-in app with surfaces, languages, working or
  live content, fire trigger, and open in new tab (DECISIONS.md D-015, GAPS.md G-020).
- 2026-10-19: "Translations" panel under Status in the Place, POI, Route, Guide, Event, and Category editors:
  per language Complete, Partial (n of m fields), or Missing, from the live form, counting the fields the
  lists count; a row opens that language's tab.
- 2026-10-27: uploads alike everywhere (limits checked first incl. the global one, progress rows, Retry, Cancel,
  announcements), multi-file picker with drop, Replace only for DRAFT Assets, one "Used in" card, floor-plan alt
  text, decorative confirmed; Category "Applies to" lock shown (DECISIONS.md D-032).
- 2026-10-27: Guide story as ordered blocks: text and references interleaved, captions, drag / position
  reordering, insert after any block or text node, alt text shown under story images; the Translation workspace
  shows every block (DECISIONS.md D-031).
- 2026-10-29: "Featured" chip and a search-language choice in the Content lists (DECISIONS.md D-035).
- 2026-10-29: activation refused from a Content list opens the editor at the first missing field (DECISIONS.md D-036).
- 2026-10-29: where-used entries link to where they are edited, triggers included; a failed check keeps archive and deactivate off (DECISIONS.md D-037).
- 2026-10-30: an image-only story block counts as written, as the backend counts it (backend D-038).
- 2026-10-30: trigger types offered by the enabled surfaces, and a "Runs on" choice per trigger (DECISIONS.md D-038).
- 2026-10-30: QR images only from the public web address in App settings → Surfaces; no stand-in (DECISIONS.md D-039).
- 2026-10-30: offline banner; changes refused before sending until a request is answered again (DECISIONS.md D-040).
- 2026-10-30: a 404 under the open Project re-checks it and closes the workspace with a Portal pointer; 403 is manager-only (DECISIONS.md D-041).
- 2026-10-30: accessibility pass over the Content screens against `14` §4 (DECISIONS.md D-042); not yet tried with a screen reader.
- 2026-11-02: end-to-end check of every Content screen against the local stand-ins; activation from lists, focus after reorder, and contrast fixed (DECISIONS.md D-043).
- 2026-11-03: organisation names and Project dates from the backend, Surfaces errors by field label, triggers put back when the Resource save is refused (DECISIONS.md D-044).
- 2026-11-04: Create a Project steps 2–3 with Templates and style presets, initialization, and resume from the picker and the Dashboard (DECISIONS.md D-045, backend D-040); C1a done except the theme editor.
- 2026-11-04: the header Project switcher scrolls its list only, so "+ Create Project" stays pinned at the bottom (owner request).
- 2026-11-04: a map opens cropped to its bounds (Map editor, linked map on the Place editor, preview): the outside is covered, and it cannot be panned past them or zoomed out further than they fill the canvas; "Edit bounds" still shows the surroundings (owner request).
- 2026-11-04: the Place editor crops its linked map in place: "Edit map area" shows the corner and centre handles, "Save map area" saves the map's bounds at once (initial view kept inside them). DRAFT maps only; an ACTIVE map points to the map editor, whose changes wait as pending changes (owner request).
- 2026-11-04: the editors' side column is 360px (was 310px), so "Partial (n of m fields)" fits beside the language in the Translations card; the row wraps rather than cutting text (owner request).
- 2026-11-04: Places have media slots, a primary image and a gallery, saved with the Place (DRAFT) or in its pending changes (ACTIVE); the editor's and the Preview section's Place pages show them, and cards show the primary image (owner request; backend D-041).
- 2026-11-04: media search ignores accents and case ("Κυμη" finds "Κύμη"), in the asset picker and the Media library; the picker keeps the selected or just-uploaded file in view whatever the filters (owner request).
- 2026-11-04: the Point of Interest "Site map" is a real OpenStreetMap map (was a schematic grid), framed and named after the Geographic Map of its Place or nearest parent Place with one (area outlined), else on every saved coordinate; the other Points of Interest are dots; click, drag, or arrow keys move the pin (owner request).
- 2026-11-04: previews in the Project's theme and app shell (D-046): editor "Preview in app", Visitor app → Preview, and its new tab.
- 2026-11-05: a save that stops after the Resource's own fields keeps their new version, so saving again finishes it instead of a false version conflict (D-047).
- 2026-11-09: the Place editor crops an ACTIVE linked map into its pending changes and applies them (D-048, to-do A56).
- 2026-11-09: Content follows the Project settings: switched-off kinds greyed in the menu, trigger types greyed by capability, Event times in the Project timezone (D-049, to-do B2).
- 2026-11-10: the Place editor links and unlinks ACTIVE maps and floor plans through their working copy, applied at once (D-050, to-do B8).
- 2026-11-10: first Playwright + axe tests in `e2e/` against the dev stack, `make e2e` (D-051, to-do A49); Content loading skeletons get `role="status"`.
- 2026-11-10: loading placeholders and the Project picker pass axe; e2e tests for the picker, five Visitor app screens, and every loading state (D-052, to-do A58).
- 2026-11-10: brand gradient deepened to 5.9–7.0:1 (D-053, to-do A46); the shell reflows at 200% zoom and 320 px, menu as a disclosure below 768 px, zoom/reflow and heading-outline tests (D-054, to-do A43 automatable part).
- 2026-11-11: Navigation editor (main menu tree, footer links, keyboard reorder, labels per language, picker shared with the Guide editor), menus drawn in the previews (D-055, to-do B15; backend D-046).
- 2026-11-11: the editors' "Preview in app" opens as a pop-up (D-056).
- 2026-10-27: pan and zoom in the map editor set the map's initial view (DECISIONS.md D-034).
- 2026-10-27: POI "3D model" with its required poster, and an "All languages" row in per-language media such as
  the audio narration (DECISIONS.md D-033).
- 2026-10-27: Place setup editable (setting, level with parent, map or floor plan) and "Open map" for outdoor
  Places (DECISIONS.md D-030).
- 2026-10-27: Route stops reorder by drag and drop, Move up / down, or a position list; per-stop warning when
  its point of interest is not ACTIVE; warning that stop links change on an ACTIVE Route; walking instructions
  labelled (DECISIONS.md D-029).
- 2026-10-27: Content quick fixes: no "Optional" on Route stops, no SEO fields in the POI, Route, and Guide
  editors, no floor-plan "Connections"; POI "Practical details" collapsed; a warning for Routes with fewer than
  two stops; the Route map lists the stops it can't draw; the Place creation hint fixed (DECISIONS.md D-028).
- 2026-10-26: Translation workspace → "Translate with MuseMind" for the open Resource and language (a "mock"
  badge on the dev box's mock gateway), AI markers ("AI · unreviewed" / "AI · reviewed", pending) in the matrix
  and the editor with service, time, and citations, "Mark reviewed", and a working "Unreviewed AI output" filter
  (DECISIONS.md D-026, backend D-035).
- 2026-10-26: "Translate with MuseMind" covers the whole open item: own texts, each stop, the Guide story (rich
  text), and media items, with a marker and "Mark reviewed" per part (DECISIONS.md D-027, backend D-036).
- 2026-10-26: problem details read as specified (code, URN type, structured field errors, X-UNICHE-Request-Id)
  and a field-by-field choice on a DRAFT save conflict (DECISIONS.md D-025, backend D-034).
- 2026-10-26: unsaved form state kept in browser storage per author and editor, offered back with Restore or
  Discard (DECISIONS.md D-024).
- 2026-10-26: a collapsed field group opens by itself when one of its fields has an error or is the target of
  "What needs attention", so focus reaches the field (completes DECISIONS.md D-022).
- 2026-10-23: Resource editors arranged as the prototype: form and side column together, pending chip in the head,
  Preview in app, Status and visibility, Used in (DECISIONS.md D-023).
- 2026-10-23: readiness on the Dashboard (status card) and the Resource form ("What needs attention", focus on the
  first invalid field), on backend D-033 (DECISIONS.md D-022).
- 2026-10-23: Visitor app → Translations, the Translation workspace: matrix by language, side-by-side editor with
  the Guide story and Route stops, next missing, ACTIVE through working copies (DECISIONS.md D-021).
- 2026-10-22: App settings → Surfaces (enable switches, Web public address) and the backend's QR image with its
  runtime URL in the trigger card; the stand-in stays only without an address (DECISIONS.md D-020, backend D-029).
- 2026-10-22: QR image, link, copy, download, and open in the trigger card, a stand-in opening the CMS preview of
  the visitor app with `?t=` until the app has its public web address (DECISIONS.md D-019, GAPS.md G-021).
- 2026-10-22: triggers on Places, Routes, Guides, and Events: the "How visitors reach it" card in their editors and
  chips in their lists (DECISIONS.md D-018, backend D-028).
- 2026-10-22: trigger chips under each POI row, or "No trigger, only reachable by browsing" (`12` §3).
- 2026-10-21: drag-and-drop reordering, with Move up / Move down buttons, in the Places, POIs, Routes, Guides,
  Events, Categories, and Floor plans lists (DECISIONS.md D-017).
- 2026-10-21: ACTIVE Resources edited through their working copy in the eight content editors, with
  "Pending changes" in the lists (DECISIONS.md D-016, GAPS.md G-007, backend M8w).
- 2026-10-19: "How visitors reach it" card in the POI editor (Bluetooth beacon, geo-proximity, QR code;
  AR scan target greyed as deferred), on backend D-026.
- 2026-11-19: managers delete the open Project from a card at the bottom of the Dashboard, confirmed by typing its name; lands on the picker (owner request, DECISIONS.md D-069).
- 2026-11-19: Dashboard rebuilt to `12` §3: status card with one action, getting-started guide for an empty Project, changes waiting to apply with Apply/Discard, content counts and translation bars (owner request, DECISIONS.md D-070). Packages wait for backend M8.
- 2026-11-19: Create a Project as a step bar, one step at a time with Back; behaviour unchanged (owner request, DECISIONS.md D-071).
- 2026-11-19: Project → Settings with rename, short summary, and deletion (moved from the Dashboard); the summary is also asked in Create a Project step 1 (owner request, DECISIONS.md D-072, QUESTIONS.md Q-008).
- 2026-11-19: the Project slug is made from the name, shown in lowercase under it, and never editable (owner request, DECISIONS.md D-073, QUESTIONS.md Q-009).
- 2026-11-19: Create a Project step 1 stays editable after going back; changes are saved with "Save and continue" (owner request, DECISIONS.md D-074).
- 2026-11-19: the "New place" dialog makes the slug from the title, shown under it and not editable (owner request, DECISIONS.md D-075).
- 2026-11-19: every creation dialog with a slug (Points of Interest, Routes, Guides, Events, after Places) makes it from the title, not editable (owner request, DECISIONS.md D-076).
- 2026-11-19: typed latitude and longitude always show the pin on the Point of Interest site map (off-screen points, decimal comma, attribution) (owner report, DECISIONS.md D-077).
- 2026-11-19: the page head (editors: breadcrumb, title, status, main action; other pages: title and actions) stays pinned while the page scrolls (owner request, DECISIONS.md D-078).
- 2026-11-19: every size in rem on Tailwind's scale; the root font size steps by screen width (87.5 % on laptops) (owner request, DECISIONS.md D-079).
- 2026-11-19: thin scrollbars without arrows; page titles bold instead of extra-bold (owner request, DECISIONS.md D-081).
- 2026-11-19: references and route stops in an editor's "Preview in app" open the item's own screen, with Back (owner request, DECISIONS.md D-082).
- 2026-11-19: the workspace menu fits the window without scrolling; rows tighten on short windows (owner request, DECISIONS.md D-083).
- 2026-11-24: the workspace menu folds by group and shrinks to an icon rail, both remembered per browser (owner request, DECISIONS.md D-084).
- 2026-11-24: no icons in the workspace menu and no icon rail; groups still fold (owner request, DECISIONS.md D-085).
- 2026-11-26: the owner's visitor-map design on every map (soft base map, named pins, dotted routes, rounded controls,
  legend), with the "Find a place" list, type tabs, and popup in the Map editor and Preview in app (owner request,
  DECISIONS.md D-086, QUESTIONS.md Q-010).
- 2026-11-26: a bounded map always fills its frame; visitors cannot zoom out past the zoom at which the bounds cover
  the canvas, nor pan outside them (owner request, DECISIONS.md D-087).
- 2026-11-26: the map's search, filters, and buttons as white pills and round buttons, recentre in purple (owner
  request, DECISIONS.md D-088).
- 2026-11-26: the visitor map's search on the map itself, narrowing pins, routes, and list (owner request,
  DECISIONS.md D-089).
- 2026-11-26: Enter in the map's search finds locations inside the map's area (Nominatim) and moves the map there
  (owner request, DECISIONS.md D-090).
- 2026-11-27: the visitor map's "Find a place" panel lists the locations found by the search and the one shown on
  the map, and offers "Search this area" on an empty map (owner request, DECISIONS.md D-091).
- 2026-11-27: zoomed out, a map limited to its bounds shows its whole area; the Place editor's map opens fitted to
  it (owner request, DECISIONS.md D-092).
- 2026-12-02: Create a Project shows styles by the kind of place they suit, the chosen one pinned beside the list with
  its details (owner request, DECISIONS.md D-116, D-117).
- 2026-12-03: an animated sign-in screen after the owner's design, in English or Greek (owner request,
  DECISIONS.md D-118).
- 2026-12-03: the welcome page drops "Continue where you left off"; the cover placeholder is a darker lavender
  (owner request, DECISIONS.md D-119).
- 2026-12-03: the editors no longer show "Internal name" (owner request, DECISIONS.md D-120).
- 2026-12-03: "Preview in app" and the scaled app previews fit the window on every screen (owner request,
  DECISIONS.md D-121).
- 2026-12-03: one CMS size from tablets up, 13.5 px at 100 % zoom (owner request, DECISIONS.md D-122).
- 2026-12-03: "Preview in app" shows the whole screen of each device, larger on large windows (owner request,
  DECISIONS.md D-123).
- 2026-12-02: Spatial Areas: Places, maps and floor plans in one section; Building / Floor / Room / Place; floor plan or
  map edited on the area's page with one Save (owner decision, DECISIONS.md D-113 to D-115, QUESTIONS.md Q-012).
- 2026-12-02: "Preview in app" beside Apply changes / Save, and a smaller screen that fits the pop-up (owner request,
  DECISIONS.md D-112).
- 2026-12-02: editors' cards in one order: texts, placement, media, triggers, details (owner request, DECISIONS.md D-111).
- 2026-12-02: the welcome page redesigned: continue card, search, status tabs, cover cards (owner request, DECISIONS.md
  D-110).
- 2026-12-02: indoor Routes without setting choice, mode, difficulty, or distance (owner report, DECISIONS.md D-109).
- 2026-12-02: the Template's kind of Project decides maps, floor plans, or both, with no setting for the author (owner
  instruction, DECISIONS.md D-108).
- 2026-12-02: Place setup without the map or floor plan cards when one kind is offered (owner report, DECISIONS.md D-107).
- 2026-12-02: the CMS offers only maps, only floor plans, or both, as the Project's Template and Features say (owner
  request, DECISIONS.md D-106; GAPS.md G-038 for the museum Template).
- 2026-12-02: Place setup chooses "Geographic map" or "Floor plan" directly (owner report, DECISIONS.md D-105).
- 2026-12-02: an indoor point of interest is placed on its Place's floor plans from its own editor (owner request,
  DECISIONS.md D-104, QUESTIONS.md Q-011); indoor Routes and indoor-only Projects to follow.
- 2026-12-02: Place setup points to the Type field for a floor plan (owner report, DECISIONS.md D-103).
- 2026-12-02: "+ Add point" on the floor plan creates a point of interest where the author clicks (owner request,
  DECISIONS.md D-102).
- 2026-12-02: the preview's route screen after the owner's design, with Start the route and a stop-by-stop walk (owner
  request, DECISIONS.md D-101).
- 2026-12-01: editors without the version in the head, a shorter Status panel, and What needs attention in a dialog
  (owner request, DECISIONS.md D-100).
- 2026-12-08: App settings → Appearance (style, fine-tune, brand, chrome, preview) and Features (owner request,
  DECISIONS.md D-126); to verify signed in.
- 2026-12-08: Pages list and Page builder against the backend's new Pages API (owner request, backend first:
  backend D-049; DECISIONS.md D-127; open parts in G-042); to verify signed in after the backend restarts.
- 2026-12-09: Overview redesign (D-128), then the Overview removed at the owner's request (D-134).
- 2026-12-10: Aegean search only on a region's home, within the region (D-147); to verify signed in.
- 2026-12-10: the burger menu as a full screen in the theme's colour (D-146); to verify signed in.
- 2026-12-11: Aegean web pages: the place page and map to the owner designs, lists and detail pages to match (D-148); to verify signed in.
- 2026-12-14: Gallery House phone home to the owner design, fixed tabs and the code sheet (D-149); opening hours wait on Q-013 (G-044); to verify signed in.
- 2026-12-14: Gallery House phone floor plan to the owner design (D-150); room outlines and service points wait on G-045; to verify signed in.
- 2026-12-14: Gallery House phone guides list to the owner design (D-151); the audience waits on G-046; to verify signed in.
- 2026-12-14: Gallery House phone guide page to the owner design (D-152); to verify signed in.
- 2026-12-14: Gallery House phone collection to the owner design (D-153); material and period wait on G-047; to verify signed in.
- 2026-12-14: Gallery House phone exhibit page to the owner design (D-154); the Gallery phone set is complete; to verify signed in.
- 2026-12-14: Gallery House web pages to the owner designs (D-155): home, floor plan, guides, guide, collection, exhibit; routes stay generic (no artboard); to verify signed in.
- 2026-12-10: the preview organised by theme (`preview/themes/`, registry `designOf`; Aegean only for its screens)
  and the Aegean point-of-interest page (D-145); to verify signed in.
- 2026-12-10: the route walk of the "Several sites in one app" styles in the route page's look (D-144); to verify
  signed in.
- 2026-12-10: the event page of the "Several sites in one app" styles, per the owner's design (D-143); to verify
  signed in.
- 2026-12-10: the phone map of the "Several sites in one app" styles, per the owner's design (D-142); to verify
  signed in.
- 2026-12-10: the kiosk of the "Several sites in one app" styles: place chooser, place page, map page, and the
  pages of what a place holds (owner design and answers, D-141); to verify signed in.
- 2026-12-10: the route page of the "Several sites in one app" styles on a phone (owner design, D-140); to verify
  signed in.
- 2026-12-10: an Event date may have a start only, "Ends (optional)" (owner request; backend D-051 first, D-139);
  to verify signed in after the backend container is rebuilt.
- 2026-12-09: the region home of the "Several sites in one app" styles (Aegean Network) on a phone, in Preview in
  app and on the Preview page (owner design, D-138); to verify signed in.
- 2026-12-01: lists hide archived items by default, show no slugs, and keep a fixed search width (owner request,
  DECISIONS.md D-099).
- 2026-12-01: list rows reorder by the drag handle (arrow keys when focused); no "+ Sub" on Categories (owner request,
  DECISIONS.md D-098).
- 2026-12-01: the Dashboard's warnings in a dialog (owner request, DECISIONS.md D-097).
- 2026-12-01: a Route's stops in the preview as a map and stop cards one after the other, with Previous / Next
  (owner request, DECISIONS.md D-095); the Route distance in kilometres (D-096).
- 2026-12-01: the Dashboard as status banner, Suggested next steps, Languages and Project details cards, and content
  tiles (owner request, DECISIONS.md D-094).
- 2026-11-27: dialogs keep their title and buttons in view and scroll only their content; the New map dialog fits a
  laptop window (owner request, DECISIONS.md D-093).

## Next

### C0d — Quality gates

- ESLint and Prettier, Vitest, Playwright with axe as `make test` and `make a11y`, CI running all of them;
  `package-lock.json` removed. Closes G-010, G-011, G-012, G-013, G-014. Placed after C0c by owner
  priority; C0c already brings the first Playwright and axe tests.
- 2026-11-10: `package-lock.json` is already removed and Vitest comes with Vite+ (D-067); ESLint and
  Prettier versus Vite+'s oxlint and oxfmt is Q-007.

### C0e — Dashboard shell

- `12` §3 Dashboard as far as backend data exists (status card, empty five-step guide). Depends on backend
  M8 for readiness and statistics; until then the shell and the empty state only. Part of G-008.

### C1a — Initialization steps 2–3 and resume

- `12` §4 Create a Project steps 2–3, "resume initialization" in the picker. Depends on backend M2a and the
  `POST /initialize` slice. Closes the rest of G-008.
