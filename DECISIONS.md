# DECISIONS

Append-only. An entry is never edited or removed; a later entry supersedes it by id. Types:
`implementation`, `spec-interpretation`, `adr`. ADR entries carry `Owner approval`. Conventions follow
the backend's DECISIONS.md.

## D-001 (2026-10-02) — Bootstrap regime

- Type: implementation
- Decision: the living documents of this repository are created from `../bootstrap-frontend-prompt.md`.
  The bootstrap session changed no source, build, configuration, or test file here. `node_modules/` and
  `dist/` were produced by `pnpm install` and `pnpm run build`; both are gitignored.
- Why: every later session continues from one short prompt against truthful documents.
- Alternatives: fixing gaps during the bootstrap; rejected.
- Affected specs: none.

## D-002 (2026-10-02) — Specs and backend are read-only from this repository

- Type: implementation
- Decision: no frontend session creates, edits, or deletes files in `../uniche_iguide_specs` or
  `../uniche_iguide_backend`. Spec changes are QUESTIONS.md `spec-change-request`s; backend needs are
  GAPS.md entries naming the backend item. Spec edits made on owner instruction are recorded where they
  were made (backend D-008, D-014 on 2026-10-02).
- Why: one design of record, one owner of the API contract.
- Alternatives: none.
- Affected specs: all.

## D-003 (2026-10-02) — Specs baseline

- Type: implementation
- Decision: the same baseline as the backend: `1c982b656bef9fd0470485f02401abdae56e0f61` of 2026-10-01,
  plus the uncommitted owner edits of 2026-10-02 to `02`, `07`, `08`, `10`, `12`, and specs `CLAUDE.md`
  (backend D-008, D-014). The next session moves it once those edits are committed.
- Why: both repositories must measure against the same specs.
- Alternatives: none.
- Affected specs: all.

## D-004 (2026-10-02) — Prototype precedence and the conflicts found

- Type: spec-interpretation
- Decision: `12` and `14` win on behavior, data, and flows; `iGuide CMS.html` governs visual design,
  layout, and screen composition where the text is silent; spec vocabulary is canonical over the
  prototype's (`source-notes` §CMS prototype review, 2026-10-01). `MOCKUP_PROMPTS.md` is older context and
  yields to the prototype (Montserrat and gradient actions over Inter and "no gradients"). Conflicts found
  on 2026-10-02 and resolved by this rule:
  - P1 Navigation: the prototype's "Kiosk menu" (`PRIMARY · KIOSK`), `FOOTER · WEB`, `UTILITY` context, and
    surface selector give way to one `PRIMARY` and one `FOOTER` shared by every surface (`03` §13, `12` §3);
  - P2 audit actions `APPLICATION_STATUS_CHANGED`, `WORKING_COPY_APPLIED`, `RESOURCE_STATUS_CHANGED`,
    `PACKAGE_REQUESTED` give way to the `05` §3 enum;
  - P3 package versions `v1.3.0` give way to the integer `version` of `04` §13;
  - P4 a `FAILED` package with `TEMPLATE_VALIDATION_FAILED`: that condition rejects the request with `422`
    and is not a `failureReason` (`07` §11);
  - P5 the Dashboard's "recalculated automatically, 2 hours ago" line is dropped (`12` §3);
  - P6 `ARCHIVED` rows offering Activate and Archive give way to Restore only (`03` §1);
  - P8 the theme's "On primary" colour does not exist (`04` §9);
  - P9 the Preview text "Nothing here is published until a Deployment Package is generated" gives way to
    `01` §5: Content reaches visitors when the Application is `LIVE`, without a package;
  - P11 the MuseMind action is hidden until the gateway exists (`12` §3, backend Milestone 13).

  P7 and P10 are open (QUESTIONS.md Q-001, Q-002).
- Why: the bootstrap rule; `STATUS.md` records `12` as validated against the prototype on 2026-10-01.
- Alternatives: prototype first; rejected, because the prototype predates the 2026-10-01 spec decisions.
- Affected specs: `12`, `14`, `source-notes`.

## D-005 (2026-10-02) — API sync mechanism and generator

- Type: implementation
- Decision: copy of the backend contract at `api/openapi.yaml`, with `api/SOURCE` holding the backend
  commit; `make api-sync` copies it from `../uniche_iguide_backend/openapi/openapi.yaml` and regenerates
  `src/api/generated/` with openapi-typescript; requests go through openapi-fetch with middleware for the
  bearer token, the single `401` retry, and RFC 7807 parsing, reusing `src/platform/auth.ts`; CI
  regenerates and fails on a diff; generated files are never edited. Built by PLAN.md C0b.
- Why: types only plus a thin fetch client keep the existing session code, add no runtime framework, and
  make drift a compile error.
- Alternatives: openapi-generator `typescript-fetch` (large generated runtime, Java toolchain); orval
  (couples to a query library the CMS does not use); hand-written types (current gap).
- Affected specs: `07` §14, `10` §8; backend D-004.

## D-006 (2026-10-02) — Tooling found in place

- Type: implementation
- Decision, as found in commits `e43b01e` and `4c6789c`: Vue 3.5, TypeScript 6, Vite 8 on port `5173`
  (`strictPort`), vue-router 4, vue-tsc; Tailwind 3 with shadcn-vue configuration, radix-vue,
  class-variance-authority, tailwind-merge, lucide-vue-next; @vueuse/core; keycloak-js 26 with
  `check-sso`, PKCE `S256`, `checkLoginIframe: false`, tokens in memory; runtime configuration through
  `window.__UNICHE_CONFIG__` in `public/config.js` with `VITE_*` fallback and no defaults; reactive stores
  without Pinia; `fetch` for requests and XHR for upload progress; Leaflet 1.9 with OpenStreetMap tiles and
  Nominatim; Montserrat and the prototype palette in `src/style.css`.
- Why: recorded retroactively; the specs leave these open.
- Alternatives: none evaluated.
- Affected specs: `01` §1, `12`.

## D-007 (2026-10-02) — pnpm is the package manager

- Type: implementation
- Decision: `pnpm-lock.yaml` is the only authoritative lockfile; installs use
  `pnpm install --frozen-lockfile`. `package-lock.json` is out of sync and is removed by PLAN.md C0d.
- Why: verified 2026-10-02: `npm ci` refuses the stale `package-lock.json`; pnpm installs from its
  lockfile, and typecheck and build pass.
- Alternatives: regenerate `package-lock.json` and use npm.
- Affected specs: none.

## D-008 (2026-10-02) — The CMS calls only the authoring API and Keycloak

- Type: spec-interpretation
- Decision: organization names, `/me/authorization`, and Project data come through the backend
  (`GET /api/v1/organizations`, `/me/authorization`, `/organizations/{orgId}/projects`); the CMS never
  calls the Catalogue. This differs from the Media Editor reference frontend, which calls the Catalogue
  for `/me/authorization` and organization names.
- Why: `07` §2 ("It talks to `/api/v1/**`") and `12` §7; one origin to configure and one error model.
- Alternatives: direct Catalogue calls, which need Catalogue CORS for the CMS origin.
- Affected specs: `02` §10, §11, `07` §2, `12` §7.

## D-009 (2026-10-02) — First goal: platform integration on the dev box

- Type: implementation
- Decision: owner priority of 2026-10-02 (backend D-015). `Now` is C0a (dev-box wiring and live sign-in),
  C0b (API sync), and C0c (C0 screens against the backend); quality gates follow as C0d.
- Why: every later step stands on sign-in, authorization, and the picker.
- Alternatives: quality gates first.
- Affected specs: `08` §Companion repositories C0.

## D-010 (2026-10-02) — Dev box uses the live platform; `dev/` stand-ins are optional

- Type: implementation
- Decision: the default local setup signs in to the live realm (`https://idp.uniche-eccch.eu`, client
  `iguide-web`) and the backend calls the live Catalogue. `dev/docker-compose.yml` (local Keycloak,
  Catalogue mock, S3 mock) stays for offline work; its tokens are not accepted by the live Catalogue.
  Its tool slug is corrected to `iguide` by C0a.
- Why: verified 2026-10-02: `iguide-web` exists on the live realm with the `localhost:5173` redirect and
  web origin, and the backend works against the live Catalogue (backend TRACEABILITY.md R3).
- Alternatives: stand-ins as default.
- Affected specs: `10` §4, §6.

## D-011 (2026-10-02) — Categories are ordered by `sortOrder`

- Type: implementation
- Decision: the Categories list sorts by `sortOrder` with manual reordering, like Places, Points of
  Interest, Routes, Guides, and Events. On owner instruction `12` §3 and `07` §14 were aligned with `06` §16
  in the specs commit `a792ede`. The prototype's "Sorted by last update" gives way. Resolves QUESTIONS.md
  Q-001.
- Why: the author's order is the order of the visitor's Category filter (`03` §10).
- Alternatives: `updatedAt`, as the prototype and the earlier `12` §3.
- Affected specs: `06` §16, `07` §14, `12` §3.

## D-012 (2026-10-02) — Primary action keeps the gradient only where it passes 4.5:1

- Type: implementation
- Decision: the page's primary action keeps the prototype's gradient pill, with colour stops darkened so
  that white text reaches at least 4.5:1 at every point of the gradient (WCAG 2.1 AA 1.4.3), verified by the
  axe check and a contrast test over the lightest stop. If no stop set keeps the look and passes, the
  primary action falls back to the solid UNICHE purple pill (`#4c1d8b`, about 11:1 with white). Resolves
  QUESTIONS.md Q-002.
- Why: the prototype governs visuals (D-004) but WCAG 2.1 AA is a gate (`14` §1); the light cyan end of the
  current gradient cannot carry white text at 4.5:1.
- Alternatives: the gradient as drawn (fails); solid purple everywhere (loses the prototype's hierarchy).
- Affected specs: `14` §1, prototype.

## D-013 (2026-10-02) — Specs baseline moved to `a792ede`

- Type: implementation
- Decision: the specs baseline is `a792ede3086068f24ffb2c07f608215bee4ec516` (2026-10-02 15:36 +0300).
  Supersedes the baseline of D-003; same as backend D-016.
- Why: the owner committed the edits on 2026-10-02.
- Alternatives: none.
- Affected specs: `02`, `07`, `08`, `10`, `12`, specs `CLAUDE.md`.

## D-014 (2026-10-19) — "Preview" in the resource editors is drawn by the CMS until the runtime exists

- Type: owner decision (2026-10-19) and spec-interpretation
- Decision: the Place, Point of Interest, Route, Guide, and Event editors have a "Preview" button beside
  Save (owner's placement). It opens, at the top of the right column, a panel that draws the Resource in a
  visitor shell on a Mobile, Web, or Kiosk screen, scaled to the panel (`components/editor/ResourcePreview.vue`,
  `workspace/preview.ts`). It renders the live form, unsaved changes included, in the language of the
  active tab; a text missing in that language shows the default-language value, as the manifest fills it
  (`11` §3), outlined and labelled in red. Media follow the runtime's choice: the binding of the previewed
  language, else the one for every language (`11` §3).
- Why: `12` §3 asks for the Resource "rendered in the effective theme on the enabled surfaces", which
  means the web runtime in an iframe fed by `manifest?preview=true` (`12` §3 Preview); neither the runtime
  nor the backend preview API exists yet. The owner chose a stand-in now over waiting.
- Consequences: it is an approximation in the default UNICHE theme, shows all three surfaces (no
  surfaces or theme exist yet), and has no fire-trigger control (GAPS.md G-020). Replaced by the runtime
  iframe with C5.
- Alternatives: wait for the runtime; preview the saved version only.
- Affected specs: `11` §3; `12` §3 Resource editors, Preview.

## D-015 (2026-10-19) — Visitor app → Preview is a navigable stand-in app

- Type: owner decision (2026-10-19) and spec-interpretation
- Decision: the Preview section (`12` §3 Preview, mockup screen 14) is a CMS-drawn visitor app built on the
  editors' preview (D-014): surface chips (Web, Mobile, Kiosk), language chips, "Working content" (drafts
  and active) or "Live content" (active only), a status line counting titles missing in the language, a
  "Fire trigger" control, and "Open in new tab" (`/projects/{id}/app-preview`, no CMS chrome, the
  author's own session, nothing shareable). Inside: a shell with a default menu (Home and one item per
  content kind) standing in for the PRIMARY Navigation, a bottom bar on Mobile, Home (highlights from
  `featured`, then a row per kind), a list per kind, search over titles, summaries, and exhibit numbers,
  and detail screens linked to each other (route stops, guide items, event links, sub-places, POIs of a
  place). A fired QR trigger opens its target with a note; a beacon or geo-proximity trigger only shows a
  "Nearby" suggestion, as `03` §14 and `13` §7 require. Data comes from the authoring endpoints
  (`workspace/previewData.ts`), not `manifest?preview=true`.
- Why: the owner chose the stand-in over waiting for the runtime and the backend manifest.
- Consequences: no Pages, Navigation, theme, or surfaces are reflected (GAPS.md G-020); the content is
  loaded once per visit to the screen and reloads with it.
- Alternatives: the real runtime in an iframe; the backend manifest first.
- Affected specs: `03` §14; `11` §3, §9; `12` §3 Preview; `13` §7.

## D-016 (2026-10-21) — Editing ACTIVE Resources through their working copy

- Type: spec-interpretation and owner decision (2026-10-20: all eight content kinds, with backend D-027)
- Decision: the Place, POI, Route, Guide, Event, Category, map, and floor plan editors edit an `ACTIVE` Resource
  through its working copy (`12` §3 Resource editors, §4 Edit an ACTIVE Resource):
  - `useResourceEditor` loads the copy when the Resource has one and fills the form from `resource`, the
    backend's rendering of the copy; saves of an ACTIVE Resource go to `PUT .../working-copy` with the whole
    state (`platform/workingCopies.ts`; each adapter builds the payload from the same input as its DRAFT
    save); "Apply changes" in the header saves pending edits first, then applies after a confirmation naming
    the Resource; "Save draft" and "Discard changes" sit in the amber banner;
  - after an apply `409` the CMS reads the live row and lists the fields that differ, scalar fields by name
    and translated fields as `translations.<lang>.<field>`, anything else (lists, rich text) as a whole, each
    with "Mine" or "Current"; "Save my choices" reopens the copy on the current version (backend D-027), and
    the author applies again. The CMS computes the paths itself, since the backend sends no
    `conflictingFields` yet (backend G-034);
  - the banner names the last editor "you" or "another author" from the copy's subject until Audit Events
    give a display name;
  - POI triggers stay rows of their own (backend D-026): a "Save draft" of an ACTIVE POI saves trigger changes
    live, as before;
  - lists show a "Pending changes" badge and a "Pending changes" filter chip from `hasWorkingCopy`.
- Why: AGENTS.md §4 rule 6; owner priority.
- Consequences: deactivating or archiving discards the copy, and the confirmation says so; the editors'
  preview stand-in (D-014) shows the form, which is the copy.
- Alternatives: per-field merge in the backend (`07` §15 leaves it to the CMS); read-only ACTIVE editors until
  the generated client (rejected by the owner).
- Affected specs: `03` §1; `07` §14–15; `12` §3, §4, §5.

## D-017 (2026-10-21) — Manual reordering in the content lists

- Type: spec-interpretation (owner request 2026-10-21)
- Decision: the Places, Points of Interest, Routes, Guides, Events, Categories, and Floor plans lists reorder by
  drag and drop on a handle, persisted through `PUT .../{kind}:order` (`12` §3 Content library), in
  `workspace/useReorder.ts`, `components/ReorderControls.vue`, and `platform/ordering.ts`:
  - a row moves only among its siblings: the same parent in the Place and Category trees (Categories also per
    scope), the same Place for floor plans (the order of its floor switcher, `12` §3 Maps & Floor Plans), and
    every row in the flat lists; the siblings take back the positions they held, so no other row moves and the
    request lists every id of the Project, as the backend requires;
  - "Move up" and "Move down" buttons on every row are the keyboard path (AGENTS.md §4 rule 7); a polite live
    region announces the new position;
  - reordering is off while a search, a status chip other than All, or a Category filter is active, since a
    move among the visible rows would not say where hidden rows go; the list says so;
  - the new order shows at once and is saved; a failed save restores it, and `INCOMPLETE_ORDER` (a row added or
    removed meanwhile) reloads the list;
  - `sortOrder` changes never touch `version` (backend D-019), so reordering works on ACTIVE Resources and their
    working copies alike.
- Why: `12` §3 names drag and drop and the order endpoint but not trees, filters, or the keyboard path.
- Alternatives: moving across parents by drag (rejected: changing the parent is an edit with its own rules, done
  in the editor); a reorder mode with its own Save (rejected: one action per move is simpler to undo).
- Affected specs: `12` §3; `14` §4.

## D-018 (2026-10-22) — Triggers on every content kind

- Type: spec-interpretation (owner request 2026-10-22, with backend D-028)
- Decision: the "How visitors reach it" card and the list chips cover Places, Routes, Guides, and Events as well as
  Points of Interest (`12` §3 lists the card under "Common to every kind"):
  - `platform/triggers.ts` takes the target kind (`listTargetTriggers`, `syncTriggers`, `groupTriggersByTarget`);
    triggers stay rows of their own, saved live before a DRAFT save and with "Save draft" of an ACTIVE Resource,
    never in its working copy (D-016, backend D-026);
  - the geo-proximity default is the Resource's position where it has one: a POI's own, a Place's stored
    coordinates, a Route's first stop's POI, an Event's chosen POI else its Place; a Guide has none;
  - the lists show chips under the slug; only the POI list says "No trigger, only reachable by browsing", since
    `12` §3 asks it of Points of Interest only;
  - the preview stand-in (D-015) fires a trigger on its own target kind, not only on POIs.
- Why: the backend accepts these targets since backend D-028; `12` §3 and `03` §14 set no kind limit.
- Consequences: an active trigger keeps its target in use, so deactivating or archiving it shows the where-used
  block naming the trigger. A Route Stop has no trigger of its own; it is reached by its POI's triggers (`03` §14).
- Alternatives: a trigger screen of its own (rejected by `12` §3); the "No trigger" text on every list (not asked).
- Affected specs: `03` §14; `11` §9; `12` §3.

## D-019 (2026-10-22) — The QR image is drawn by the CMS until the app has its public web address

- Superseded 2026-10-30 by D-039: no stand-in; without the address the card says the QR cannot be produced.

- Type: owner decision (2026-10-22) and stand-in, like D-014 and D-015
- Decision: every QR code row of the "How visitors reach it" card shows a QR image, the link it encodes, and
  "Copy link", "Download PNG", and "Open" (`components/editor/QrCodePreview.vue`, the `qrcode` 1.5.4 package):
  - the link is the CMS's stand-in visitor app, `/projects/{id}/app-preview?t={code}`, with the `?t=` of the
    runtime URL scheme (`11` §9); `AppPreviewView` fires the QR trigger with that code once the content is loaded,
    so the stand-in app opens its target, or says no such code exists;
  - the image follows the code as typed; a new row without a code says that saving generates one.
- Why: the backend's `qr.png` answers `422 NO_PUBLIC_BASE_URL` until App settings → Surfaces exists (backend
  G-033), the visitor app does not exist yet, and the owner wants to see and try the QR now.
- Consequences: the image is not the one to print for visitors: it opens the CMS, for signed-in authors on a device
  that reaches it (GAPS.md G-021). The card states this.
- Alternatives: a configured temporary base URL in the backend's `qr.png` (rejected: it would print codes for an
  address that does not exist yet); waiting for Milestone 2.
- Affected specs: `03` §14; `11` §9; `12` §3 Resource editors, Preview; §4 Generate a QR code.

## D-020 (2026-10-22) — Surfaces tab and the backend's QR image

- Type: owner decision (2026-10-22, with backend D-029); supersedes D-019 where the Project has a public web address
- Decision:
  - App settings → Surfaces (`views/workspace/SurfacesView.vue`, `platform/surfaces.ts`) lists Web, Mobile, and
    Kiosk with an enable switch each and the Web surface's public web address, saved together with
    `PUT .../surfaces` (`12` §4 Change surfaces); all three are offered while Templates do not exist (backend
    M2a), and the address rules are the backend's (https origin, http only for localhost);
  - a saved QR code whose trigger has a `runtimeUrl` shows the backend's `qr.png`, fetched with the author's
    token as a blob (`apiBlob`, `components/editor/BackendQrCode.vue`), with the runtime URL, Copy link, Download
    PNG, and Open (`12` §4 Generate a QR code); an unsaved or changed code says to save first;
  - without an address the stand-in of D-019 stays, with a link to App settings → Surfaces.
- Why: the backend renders the real QR once the WEB surface has `publicBaseUrl` (`03` §2, `07` §14, `11` §9).
- Consequences: the address decides every printed QR, so the tab warns that changing it breaks printed codes.
- Alternatives: keep drawing in the CMS with the real URL (rejected: one image source, the backend's, for print).
- Affected specs: `03` §2, §14; `07` §14; `11` §9; `12` §3 App settings, §4 Change surfaces, Generate a QR code.

## D-021 (2026-10-23) — The Translation workspace

- Type: spec-interpretation and owner decision (2026-10-23: every kind, the Guide story, and Route stops)
- Decision: Visitor app → Translations (`views/workspace/TranslationsView.vue`, `workspace/translationCatalog.ts`,
  `platform/translations.ts`) implements the Translation workspace of `12` §3 over the per-language endpoints of
  backend D-031 and D-032:
  - a matrix of every non-archived Place, Point of Interest, Route, Guide, Event, Category, and media item by
    enabled language; each cell shows a dot and its state in words (Complete, "n of m", Missing), counting the
    fields the lists' dots count, plus a Guide's story; for media: the title, alternative text for a
    non-decorative image, and the transcript of audio and video; filters by kind, by state in the target
    language, and by title;
  - the editor shows the default language read-only beside the target language, field by field; the Guide story
    in the rich-text editor, saved through its TEXT block; each Route stop's texts as a sub-card; "Save" sends
    one request per changed part; "Next missing" opens the next listed resource whose target language is not
    complete; the editor of one resource stands for "across one Resource or a whole kind" by stepping through
    the kind with "Next missing";
  - an ACTIVE Resource is translated through its working copy: pending texts are shown, the saves carry the copy's
    version from `X-Working-Copy-Version`, and a banner says the changes are applied in its editor; a version
    conflict reloads the resource with a toast; leaving or switching with unsaved text asks first;
  - "Translate with MuseMind" and the "Unreviewed AI output" filter are shown disabled with the reason: the UNICHE
    AI gateway is not connected (`09` §16, backend M13).
- Why: owner priority; the backend endpoints exist (backend D-031, D-032).
- Consequences: a Guide without a story and a stop added only in pending changes cannot be translated here; the
  page says so and links to the editor. Archived resources are not listed.
- Alternatives: saving through each kind's whole update body (rejected: it would rebuild every kind's payload).
- Affected specs: `12` §3 Translation workspace, §5; `14` §4.

## D-022 (2026-10-23) — Readiness on the Dashboard and the Resource form

- Type: spec-interpretation (owner request 2026-10-23, with backend D-033)
- Decision: the CMS reads `GET /projects/{id}/readiness` (`platform/readiness.ts`, hand-written types, G-001) and
  shows the same codes in two places (`12` §5: "the same codes appear in the Dashboard, in activation, and on the
  Resource form"):
  - Dashboard: one status card at the top: "Ready for visitors" or "N things block going live", one sentence on
    the consequence, at most three blocking items with links to the editor that fixes them ("Show all" for the
    rest), and the warnings in a disclosure; computed on every visit, no recompute button (`12` §3);
  - Resource form: in the Status panel of an ACTIVE Resource, "What needs attention" lists its own items (blocking
    or warning, in words, with the language); a click opens that language's tab and focuses the field;
    `PENDING_WORKING_COPY` is left out there, since the pending-changes banner says it; DRAFT Resources are not
    evaluated by readiness, so their panel keeps the activation hint;
  - after any save or activation `422` the editor focuses the first field in error (`data-path` on the translated
    fields, the `f-<field>` ids elsewhere), falling back to the error summary;
  - every readiness code of `07` §14 has one plain-language sentence, the not-yet-produced ones included, plus the
    two Route codes of backend Q-017.
- Why: `12` §3 Dashboard and §5; the to-do item "Readiness codes".
- Consequences: a field inside a collapsed group (such as a POI's "Practical details") is not focused until the
  group is opened; focus then falls back to the error summary.
- Alternatives: a separate readiness screen (the Launch screen of `12` §3 will hold the full list once it exists).
- Affected specs: `07` §14; `12` §3 Dashboard, Resource editors, §5; `14` §4.

## D-023 (2026-10-23) — Resource editors arranged as the prototype

- Type: owner decision (2026-10-23, from a side-by-side comparison with the prototype)
- Decision: `EditorShell.vue`, shared by every Resource editor, follows the prototype's arrangement (AGENTS.md §2, §6):
  - a 760px form column beside a 310px side column, within 1090px, instead of a form stretched across the screen
    with the side column at the far edge;
  - the head carries the status chip and, while a working copy exists, a "Pending changes · edited by …" chip on the
    title's line, and the meta line ends with the version;
  - the side column holds, in order: a "Preview in app" button with the preview below it (was a header button),
    "Status and visibility" (Status, Slug, Version, Last updated, Created; full-width Activate/Deactivate/Restore
    and an Archive outline button; the readiness list of D-022), Translations, and "Used in (n)" from the same
    `GET .../references` as the archive check, linking to each referrer.
- Consequences: the prototype's "By" row is left out: the read DTOs carry no last editor and names wait for Audit
  Events (backend G-034). No editor's fields or behaviour change.
- Affected specs: `12` §3 Resource editors; prototype `iGuide CMS.html`.

## D-024 (2026-10-26) — Unsaved form state kept in browser storage

- Type: spec-interpretation (owner request 2026-10-26; `12` §5, §6 session expired; AGENTS.md §4 rule 11 [ARC_5.8])
- Decision: `useResourceEditor` keeps an editor's unsaved form in `localStorage`, for every Resource editor:
  - the key is `iguide:draft:<author's subject>:<editor path>`, so a draft belongs to one author and one Resource;
    the value is the form state, the time, and the Resource's version it started from; nothing is sent to the
    backend before the author saves, and no token or other session data is stored;
  - it is written 0.6 s after typing stops and again when the page is hidden or unloaded (a reload, a closed tab,
    the login redirect after a failed refresh);
  - opening the same editor with a stored draft that differs from what was loaded shows "Unsaved changes from
    <time> are kept in this browser" with Restore and Discard; when the Resource's version changed meanwhile, the
    banner says so, and saving then meets the usual version conflict;
  - the draft is removed when the form is saved, applied, discarded, or back to its saved state, when the author
    discards it, and when the author confirms "Leave without saving";
  - storage that is full or blocked is ignored; the leave guard still protects the form.
- Why: "a lost session does not lose an hour of writing" (`12` §5).
- Alternatives: `sessionStorage` (rejected: lost with the tab, which is what the rule guards against).
- Affected specs: `12` §5, §6.

## D-025 (2026-10-26) — Problem details read as specified, and a field-by-field DRAFT save conflict

- Type: spec-interpretation (owner request 2026-10-26, with backend D-034; `07` §15, `12` §5)
- Decision:
  - `ApiError` reads RFC 7807 problem details: `code` from `code`, else the suffix of the URN `type`
    (`urn:uniche:iguide:problem:<CODE>`), else an earlier bare `type`; the message from `detail`, then `title`;
    `errors[{path, code, message}]` kept with their codes as `fieldErrors` beside the "path: message" `details`
    the forms and adapters already use; `requestId` from the body, else `X-UNICHE-Request-Id`, else
    `X-Request-Id`. Requests accept `application/problem+json`. Both the earlier envelope and the new one read
    the same, so the CMS works before and after the backend change;
  - a `409 VERSION_CONFLICT` on a DRAFT save opens the same field-by-field choice as an apply conflict (D-016):
    the CMS reads the current row, compares its form state with the author's (scalar fields by name,
    `translations.<lang>.<field>` per field, lists and rich text whole), and "Save my choices" saves the merged
    form on the current version; "Reload their version" stays. The working-copy save conflict keeps its own path.
- Why: G-006; `12` §5 asks for "mine" or "current" per conflicting field and no automatic merge.
- Consequences: the paths are computed by the CMS, since the backend sends no `conflictingFields` yet, and the
  dialog names no last editor until Audit Events exist (backend G-034).
- Affected specs: `07` §15; `12` §5, §6.


## D-026 (2026-10-26) — MuseMind translation, AI markers, and "mark reviewed"

- Type: spec-interpretation (owner choice 2026-10-26: all of it, on a mock gateway; with backend D-035; `12` §3
  Translation workspace, `03` §1 Content provenance)
- Decision:
  - the CMS never calls the AI gateway: `src/platform/ai.ts` calls the backend's `GET /ai/status`,
    `POST …/translations/{lang}:translate`, `POST …/translations/{lang}:mark-reviewed`, and
    `GET /projects/{p}/ai-provenance`;
  - "Translate with MuseMind" works on the open Resource and target language when the status is `MOCK` or
    `AVAILABLE`; `MOCK` shows a "Mock" badge and says so in the toast, `DISABLED` (or an unreadable status) keeps
    the button off with the reason, and media items say they are not machine-translated yet. When the target
    language has text, or the form has unsaved changes, the author confirms first. The response is applied as a
    save is (versions, `X-Working-Copy-Version`, pending changes for an ACTIVE Resource). Only the plain fields are
    translated; the Guide story, Route stops, and media items stay by hand (since D-027 they are translated too);
  - markers come from the provenance list, keyed by kind, Resource, and language: "AI · unreviewed" (amber) or
    "AI · reviewed" (grey), with "· pending" when the text is only in the pending changes, as text in the matrix
    cells and the editor, never colour alone. The editor shows the open language's service, source language,
    generation and review times, and the citations ("No citations returned." when there are none), plus the
    other languages' markers by name;
  - "Mark reviewed" records the review without changing the text; saving changed text of an AI language counts
    as a review on the backend, so the CMS re-reads the provenance after such a save;
  - the "Unreviewed AI output" filter lists Resources with any unreviewed AI language, pending ones included;
    the chip shows how many;
  - the status and the provenance load beside the matrix; if either fails the workspace still works without them.
- Why: `12` §3 asks for the action, the marker with citations, "mark reviewed", and the filter; AGENTS.md §4 keeps
  the gateway behind the backend; the gateway API does not exist yet (`08` Milestone 13), hence the mock.
- Consequences: the `CONTENT_REVIEWED` Audit Event waits for backend Milestone 7; the Resource editors show no AI
  markers yet; the real gateway adapter follows (to-do list); children, Assets, and the story came with D-027.
- Affected specs: `03` §1; `12` §3.

## D-027 (2026-10-26) — MuseMind for Route stops, the Guide story, and media items

- Type: spec-interpretation (to-do follow-up of D-026; with backend D-036; `12` §3 Translation workspace, `03` §1)
- Decision:
  - "Translate with MuseMind" translates the whole open item into the target language, part by part: the
    Resource's own texts, then each stop that exists live (`POST …/routes/{r}/stops/{s}/translations/{lang}:translate`),
    then the story's block (`POST …/guides/{g}/blocks/{b}/translations/{lang}:translate`, the rich text with its
    headings and images kept); a media item through `POST …/assets/{a}/translations/{lang}:translate` (in place, by
    its version). Each part is saved as it returns, so the versions chain as in a save;
  - a part whose default language is empty (`NOTHING_TO_TRANSLATE`) is skipped and named in the toast; the first
    other failure stops the rest, keeps what was done, and the error summary names the part it stopped at and
    what was translated before it; a version conflict reloads as a save conflict does;
  - the confirmation asks before overwriting whenever any part of the target language has text, or the form has
    unsaved changes;
  - markers are keyed by item, part, and language (`entryLocation` in `platform/ai.ts` reads `parentType` and
    `parentId` of stop and block entries); the matrix cell and the "Other languages" line summarise every part of
    a language ("unreviewed" while any part is, "pending" while any part is), and the "Unreviewed AI output" filter
    counts an item when any part is unreviewed;
  - the editor shows a marker with its own "Mark reviewed" for the Resource's texts (at the top), for each stop
    (under its title), and for the story (above it), in `components/editor/AiMarker.vue`.
- Why: `12` §3 offers MuseMind "per cell or Resource"; the parts are the Resource's in the matrix, so one action
  per item keeps the cell and the action aligned.
- Consequences: stops that exist only in the pending changes are not translated (they cannot be edited here
  either, D-021); a stop or block replaced when its pending changes are applied loses its marker (backend D-036).
- Affected specs: `03` §1; `12` §3.

## D-028 (2026-10-27) — Content screens stop offering what the specs removed

- Type: spec-alignment (owner request 2026-10-27, "Content" quick fixes A1, A3, A4, A8, A9, A13 of the to-do list,
  after a full re-read of the specs)
- Decision:
  - Route stops have no "Optional" checkbox; `RouteStop` loses `optional` (`03` §9: optional stops, per-stop
    duration, and stop triggers were removed on 2026-10-01; the backend never stored them, D-021 refused them);
  - POI, Route, and Guide editors have no "Search and sharing" (SEO) fields; `PoiTranslation`,
    `RouteTranslation`, and `GuideTranslation` lose `seoTitle`/`seoDescription`, and the clients send and read the
    backend's translations as they are (`12` §3 Page builder: SEO fields do not exist; `03` §6, §9, §11 list none);
  - the Floor plan editor has no "Connections" card and `FloorPlan` no `connections` (`03` §8, removed
    2026-10-01; floors switch by `sortOrder`); the Floor plans list no longer counts them;
  - the POI's instructions and accessibility information sit in a collapsed "Practical details" group with its
    filled count (`12` §3 Point of Interest); a field in it with an error or a readiness target still opens it
    (D-022);
  - the Route editor warns, without blocking, when the Route has fewer than two stops (`12` §3 Route, `03` §9;
    backend `ROUTE_FEW_STOPS`), and the Route map lists by name the stops it cannot draw (`12` §3 Route);
  - the Place creation dialog points to the editor's Place setup for the map or floor plan link.
- Why: the specs removed these fields and the backend refused them, so the CMS offered inputs it could never save.
- Consequences: the local "cannot be saved in iGuide yet" refusals for SEO texts and optional stops are gone; the
  Guide's refusal of Page items stays (until Pages exist).
- Affected specs: `03` §6, §8, §9, §11; `12` §3.

## D-029 (2026-10-27) — Route stops: drag and drop, position, and warnings

- Type: spec-interpretation (owner request 2026-10-27, "finish Route": to-do A2, A30, A31, A32)
- Decision:
  - stops reorder by drag and drop on a handle, by Move up / Move down, and by a position list per stop, the
    keyboard way `14` lines 179-181 ask for; each move is announced in a polite live region. Stops are part of the
    form, so the order is saved with the Route (DRAFT) or its working copy (ACTIVE), not on drop as in the lists
    (D-017);
  - each stop whose point of interest is not ACTIVE says so under its row: a draft is not seen until activated, an
    archived or missing one should be removed (`DANGLING_REFERENCE`, `07` §14);
  - on an ACTIVE Route, when the stops' order differs from what visitors see now, a warning says that stop links
    follow the position (`/routes/{slug}/stops/{n}`, `11` line 292), so links and QR codes to a stop number lead
    elsewhere after apply; a stop added at the end or the last one removed moves no other link and does not warn;
  - the walking instructions get a visible label with "shown to visitors who cannot use the map" (`14` lines
    174, 225), and the narration hint adds "stays under three minutes" (`14` lines 225-227).
- Why: `12` §3 Route asks for drag-and-drop stops; `14` asks for keyboard alternatives and visible labels.
- Consequences: the backend refuses an apply that would leave new blocking issues, such as a Route without an
  ACTIVE stop (backend D-037, 2026-10-27); the editor then heads its error summary "The changes were not applied"
  and keeps the pending changes.
- Affected specs: `11` line 292; `12` §3; `14`.

## D-030 (2026-10-27) — Place setup editable: setting, level, and the map or floor plan

- Type: spec-alignment (owner choice 2026-10-27, replacing the owner decision of 2026-10-16 that fixed the setting
  and level after creation; to-do A6, A7)
- Decision:
  - the Place editor's "Place setup" card shows the creation dialog's steps, editable: 1 · Setting (Indoor or
    Outdoor), 2 · Level (top-level, or sub-place with its parent), 3 · the map or floor plan link (`12` §3 Place);
  - a sub-place picks its own setting (`03` §5); the parent list leaves out the Place itself, the Places inside
    it, and archived Places, so no cycle can be chosen; choosing "Sub-place" without a parent is refused at the
    field;
  - the setting cannot change while a map or floor plan is linked: the other choice is disabled with "unlink the
    map / floor plan below first" (the backend refuses it with `LINKED` at `environment`, shown at the setting);
  - the link step follows the saved setting, because linking applies at once: after the setting changes, the link
    is disabled until the Place is saved;
  - a linked Place offers "Open map" or "Open floor plan" (`12` §3 Place); before, an outdoor Place had none;
  - on an ACTIVE Place the changes go into its working copy like every other field.
- Why: `12` §3 says the setup shows the three choices editable; the backend already accepted both changes.
- Alternatives: keep them fixed (the 2026-10-16 choice), which made a wrong setting cost an archive and a re-create.
- Consequences: Place media stay out (QUESTIONS.md Q-005).
- Affected specs: `03` §5; `12` §3.

## D-031 (2026-10-27) — The Guide story as ordered blocks of text and references

- Type: spec-alignment (owner request 2026-10-27, to-do A10, A11; `12` §3 Guide, `03` §11; replaces the bridge of
  2026-10-15, GAPS.md G-004)
- Decision:
  - the Guide editor's "Story" card lists the Guide's blocks as the backend stores them (backend D-022): TEXT blocks
    (rich text per language) and REFERENCE blocks (a POI, Route, Place, or Event with an optional caption per
    language), freely interleaved, several TEXT blocks allowed, the same target allowed in several blocks; the
    separate "Related" list is gone;
  - blocks reorder by a drag handle, Move up / Move down, and a position list, announced in a live region (the Route
    stop pattern, D-029); "+ Text" and "+ Reference" add at the end, "+ after" inserts after a block; a reference
    whose target is a draft, archived, or gone says so; "Change" picks another target;
  - a DRAFT saves through the block endpoints (deleted, updated, created, then `:order` with every id); an ACTIVE
    Guide sends every block in order in its working copy; each block carries every enabled language, `null` clearing
    one. This fixes two bridge losses: extra TEXT blocks moved to the end on a DRAFT save and dropped from a working
    copy. Errors land at `blocks[i]…` (a DRAFT block's own request is prefixed by the client), focus reaches them
    (`data-path`), and a nested `translations.<lang>` opens its language tab;
  - A11: the spec's "paragraph block" is the TEXT block; its rich text holds images inline as before. The text
    editor now inserts a node after any node, shows each image's alternative text in the language (or "decorative",
    or the missing warning), and offers headings at levels 2 and 3 only (`14` lines 82-83);
  - the preview renders the blocks in the order written: text with heading levels, a reference as a card with its
    caption, a text block or caption missing in the previewed language marked and shown in the default language;
  - the Translation workspace lists every block (text through the text editor, reference through its caption),
    saves changed blocks one by one, and MuseMind translates them as one part each; the story counts towards
    completeness when the Guide has TEXT blocks, as "every TEXT block written" (also in the lists' dots);
  - Page references stay refused at their field until Pages exist (backend M6).
- Why: `12` §3 asks for "a story editor of ordered blocks: a paragraph block, or a reference block … with an optional
  caption"; the backend already had the model.
- Consequences: the backend's readiness still warns `MISSING_TRANSLATION` only for the first TEXT block and never for
  captions, and an image-only TEXT block fails activation (GAPS.md G-004).
- Affected specs: `03` §11; `12` §3; `14`.

## D-032 (2026-10-27) — One upload behaviour everywhere; a visible Category scope lock

- Type: spec-alignment (owner request 2026-10-27, to-do A12, A26-A29, A37; `12` §3 Media library and §5, `14` §2-§3,
  `03` §1)
- Decision:
  - every upload path (the upload dialog, the Asset picker's "Upload new", and "Replace file") goes through
    `useAssetUpload`: the size limits come from `GET /upload-limits` and are checked before any bytes leave the
    browser, against the type's own limit and the global `maxUploadBytes` (`sizeProblem`); while the limits cannot be
    loaded nothing is sent and the file fails with a Retry; every result (done, failed, cancelled) is announced in a
    polite live region; each file shows one `UploadEntryRow` (state, progress bar, reason, Retry — disabled when the
    file is too large — and Cancel); `UploadLimits` shows the per-type limits and the global one before upload;
  - the Asset picker takes several files, by the file chooser or dropped onto the dialog, selects the first one that
    fits the field, uploads images as floor plans when the field takes floor plans, and its tiles show the type and
    "Used in n" (mockup C-04);
  - "Replace file" is offered only for a DRAFT Asset: for an ACTIVE one it is disabled with "Visitors may be seeing
    this file … upload a new file and use it instead" (`03` §1, which the backend enforces too);
  - the media detail page keeps one "Used in" card, the shell's from `GET .../assets/{id}/references` (the spec's
    endpoint, `07` §14); the `/usages` card and its client call are gone;
  - a floor-plan image takes alternative text and the decorative flag like an image, with the hint that its text
    summarises the plan (`14` §2); the picker and the media lists warn when it has none; only an IMAGE requires the
    text before activation, as the backend checks;
  - ticking "Decorative" asks for confirmation (`14` §2: a primary image of an exhibit is never decorative); the
    alternative-text and transcript helpers carry the `14` §2 guidelines;
  - a Category in use shows the other "Applies to" choice disabled, with "Used by n … Remove it from them before
    changing what it applies to." under the chips (`12` §3 Category).
- Why: `12` §5 rejects an over-limit upload before any bytes leave the browser and asks for progress and retry on
  every upload; `14` §3 announces long operations; the picker was single-file without retry, and Replace had neither
  a limit check nor progress.
- Consequences: the backend neither requires nor reports missing alternative text on FLOOR_PLAN Assets
  (`AssetReadiness` checks IMAGE only), so for plans it stays a CMS warning.
- Affected specs: `03` §1, §4; `07` §14; `12` §3, §5; `14` §2, §3.

## D-033 (2026-10-27) — A 3D model with its poster on Points of Interest; media for all languages

- Type: spec-alignment (to-do A34, A35)
- Decision:
  - the POI editor's media gain "3D model" (a THREE_D_MODEL Asset, GLB, view only) and "3D model poster" (an image
    whose alternative text describes the object): a model without a poster is refused at the model's slot before
    saving, and the model slot warns while the poster is empty (`03` lines 521-531, kept by the MVP review; the
    backend binds the poster first and refuses `MODEL_POSTER_REQUIRED` otherwise); the picker offers `.glb` files;
  - a per-language slot, such as the audio narration, has an "All languages" row first: a binding without a
    language, which visitors get when their language has none of its own (`03` lines 510-512, `11` lines 169-171).
- Why: the spec keeps the 3D viewer and the language fallback; the backend already supports both.
- Consequences: only Points of Interest offer a model, as exhibits do; other kinds can add the same slots later.
- Affected specs: `03` §4; `11` §5.

## D-034 (2026-10-27) — Pan and zoom set a map's initial view

- Type: spec-alignment (to-do A14; `12` §3 Maps: "pan and zoom update the initial view")
- Decision: in the map editor, a move the author makes (drag, mouse wheel, keys, the zoom buttons) writes the map's
  centre and zoom into its initial view, which visitors open the map at; moves the map makes itself, such as fitting
  the bounds when it loads, change nothing. The "Set initial view" button is gone; the Latitude, Longitude, and
  Zoom fields stay, so the view can be typed without pointing (`14` lines 184-185). While the bounds are edited,
  the view is left alone.
- Why: the spec asks for it; the button step was easy to forget before saving.
- Affected specs: `12` §3; `14`.

## D-035 (2026-10-29) — "Featured" and search-language filters in the Content lists

- Type: spec-alignment (to-do A16, A17; `12` §3 Content library: search "across the title columns of all enabled
  languages, with an optional language filter"; filters by status, Category, `featured`, and `pending`)
- Decision:
  - next to the search, a "in all languages / in <language>" choice narrows what the search looks at to the titles
    (Categories: names) in that language; slug, exhibit code, and Category code are searched in any case;
  - a "★ Featured" chip shows only featured rows in the Places, Points of Interest, Routes, Guides, and Events lists
    (`03`: only those kinds have `featured`); Categories have no such chip;
  - both filter in the browser like status and Category, since the lists hold every row for reordering
    (D-017); while "Featured" is on, reordering is off, as for the other filters. Shared by
    `workspace/listFilters.ts`, `components/SearchLanguageSelect.vue`, and `components/FeaturedFilterChip.vue`.
- Why: the spec names both filters; the backend has them (D-030) but the CMS lists filter locally.
- Affected specs: `12` §3.


## D-036 (2026-10-29) — A refused activation from a list opens the editor at the first missing field

- Type: spec-alignment (to-do A18; `12` §3 Activate a Resource: "a `422` lists the missing required fields and the
  CMS jumps to the first"; `12` §5: `422` errors shown at the field and summarized at the top of the form)
- Decision:
  - when "Activate" in a Content list (Places, Points of Interest, Routes, Guides, Events, Categories, Maps, Floor
    plans) answers `MISSING_REQUIRED_FIELDS`, the list hands the field errors to the editor
    (`workspace/activationHandoff.ts`, kept in memory, read once) and opens it; a toast says so;
  - the editor (`useResourceEditor`), once loaded, switches to the default language and shows them as it does
    for its own Activate: at each field, in the "Cannot activate yet" summary, focus on the first;
  - `useStatusActions` takes an `open` callback for this.
- Why: the toast listed messages without field names or a way to reach them; the editor already knows how to
  name and focus every path.
- Affected specs: `12` §3, §5.

## D-037 (2026-10-29) — Where-used entries link to where they are edited; a failed check keeps the action off

- Type: spec-alignment (to-do A19; `12` §3 Archive or deactivate: the action "first loads" the references, is
  disabled while they are not empty, "each entry linking to the referencing Resource")
- Decision:
  - `workspace/referenceLinks.ts` links every kind the where-used list can hold: Resource editors as before,
    Media to the asset editor, a trigger to the "How visitors reach it" card (`#triggers`) of the Resource it
    opens, Navigation, Pages, and the Theme to their sections (no per-row editor exists yet, M6); one label set
    (`referenceKindLabel`) serves the dialog and the editors' "Used in" card;
  - `StatusChangeDialog`: when the references cannot be loaded, for any reason, the action stays disabled with
    "Try again"; before, it stayed enabled and relied on the backend's `409`;
  - the backend today returns CATEGORY, EVENT, FLOOR_PLAN, GUIDE, MAP, POI, ROUTE, and TRIGGER; the other kinds
    are linked ahead of their modules.
- Why: a trigger row had no link and a failed check let an author archive without seeing what uses it.
- Affected specs: `12` §3.

## D-038 (2026-10-30) — Trigger types offered by surface, and a "Runs on" choice per trigger

- Type: spec-alignment (to-do A20; `03` §14 `supportedSurfaces`; `13` §1 capability matrix and its rules; `08`
  Milestone 5 "a trigger type is rejected for a surface that does not support it")
- Decision:
  - `platform/triggers.ts` holds the matrix's ceiling as the backend's `TriggerType` does: QR code on Web, Mobile
    app, and Kiosk; geo-proximity on Web and Mobile app; beacon on Mobile app only;
  - the "How visitors reach it" card reads the Project's surfaces; an "Add" chip whose type no enabled surface can
    run is disabled, and a line under the chips names the surface it needs with a link to App settings →
    Surfaces; while the surfaces cannot be read nothing is greyed (the backend still checks);
  - every row shows "Runs on": ticks for the type's surfaces (all ticked is saved as `supportedSurfaces: null`,
    every surface; the last tick cannot be removed), "(not enabled)" next to a surface that is off, and a warning
    when none of its surfaces is enabled; a `supportedSurfaces` error shows at the row;
  - a beacon says the app offers it as an ordinary link until a beacon plugin is chosen (`13` §1); camera
    recognition stays greyed as deferred; MANUAL is not offered, since every Resource is reachable by browsing
    and the backend refuses a MANUAL row (backend D-026).
- Why: every type was offered whatever the Project's surfaces, and a trigger's surfaces could not be set.
- Open: the capability half (Template capabilities and `LOCATION_TRIGGERS`/`QR_TRIGGERS` feature switches,
  `03` §2, `04` §6) waits for to-do B2.
- Affected specs: `03` §14; `13` §1.

## D-039 (2026-10-30) — QR codes come only from the public web address; no stand-in

- Type: spec-alignment (to-do A21; `11` §9 the QR image encodes the target's runtime URL with `?t=`; `03` §14
  `qr.png`; backend `qr.png` answers `422 NO_PUBLIC_BASE_URL` without the address); supersedes D-019
- Decision:
  - the "How visitors reach it" card reads the address from App settings → Surfaces (`publicBaseUrlOf`, WEB
    enabled with its `publicBaseUrl`) instead of guessing it from the saved triggers' `runtimeUrl`;
  - with an address, a saved QR code shows the backend's `qr.png` and the link it encodes, as before;
  - without one, the row says there is no QR image because the visitor app has no public web address, links to
    App settings → Surfaces, and the code is still saved; the CMS no longer draws a stand-in QR of its own
    preview, which only signed-in authors could open and which could have been printed by mistake;
  - a `qr.png` refused for the missing address says so in the same words; `QrCodePreview` only shows the
    backend's image. The `?t=` handling of the app preview stays (the Preview's "fire trigger").
- Why: a printed stand-in QR led visitors to a sign-in page.
- Affected specs: `11` §9; `03` §14.

## D-040 (2026-10-30) — Offline: changes refused before sending, a banner, cleared by the next answered request

- Type: spec-alignment (to-do A24; `12` §6 "offline CMS": mutations are disabled with a banner; reads come from what
  is already loaded; the banner clears when a request succeeds again)
- Decision:
  - `stores/connection.ts` holds `offline`: set when a request gets no response at all (network gone or backend
    down) or the browser fires `offline`; cleared by any answered request, whatever its status;
  - while offline, `platform/api.ts` refuses every non-GET request and every upload with `ApiError` `OFFLINE`
    ("You are offline, so nothing was saved…") before anything is sent; GETs still go out, so the first one
    answered clears the state;
  - `components/OfflineBanner.vue`, under the header for a signed-in author, says changes are disabled and loaded
    content stays readable, with "Check again" (`GET /me/authorization`), which also runs when the browser fires
    `online`;
  - in the editors, Save, Save draft, Apply changes, Discard changes, and the status buttons are disabled while
    offline; list actions are refused by the API layer and say so in their toast. Unsaved form state stays in the
    form and in this browser (D-024).
- Why: an author kept typing and saving into a dead connection; each save failed on its own with a generic message.
- Affected specs: `12` §6.

## D-041 (2026-10-30) — Lost access: a 404 under the open Project re-checks it; 403 is a manager-only refusal

- Type: spec-alignment (to-do A25; `07` §15: a non-member receives `404` on every path under a Project and the CMS
  shows "not found" and removes it from any cached list; a member gets `403` only for operations restricted to
  organization managers, whose controls the CMS hides from `/me/authorization`; `12` §6 Project soft-deleted)
- Decision:
  - `platform/api.ts` reports every `404` on a path under `/projects/{id}/…`; the workspace (`ProjectLayout`) then
    reads the Project once more, and only when that is `404` too it closes the workspace with "This Project is not
    available", removes the Project from the picker's list, and points to the UNICHE Platform Portal for restore
    or membership; a Resource that is merely missing keeps its editor's own "does not exist" message;
  - the Portal is linked through an optional `PORTAL_URL` (`public/config.js`) or `VITE_PORTAL_URL`; without it
    the Portal is named, not linked;
  - a `403` no longer removes the Project from the list and reads as a refusal for organization managers only;
    the CMS has no manager-only controls in the Project workspace today (Project creation is already offered
    only to managers, from `/me/authorization`).
- Why: the earlier handling had `403` and `404` the wrong way round, and losing a Project while inside it showed
  only scattered "not found" errors.
- Affected specs: `07` §15; `12` §6.

## D-042 (2026-10-30) — Accessibility pass over the Content screens

- Type: spec-alignment (to-do A40; `14` §1 the CMS is operable by keyboard alone, readable by a screen reader, usable
  at 200 percent text; `14` §4 CMS requirements)
- Decision, by requirement of `14` §4:
  - visible labels: every list search has a visible "Search" label; the shared filters read "Search in" and
    "Category"; status, type, and kind chip groups have visible labels wired with `aria-labelledby`; story blocks
    are labelled "Paragraph n" / "Heading n, level 2" with `<label for>`; trigger fields (UUID, major, minor,
    latitude, longitude, code), parent selects, stop and block positions, occurrence start/end/status, map
    placement coordinates, Linked Place, and the dialog searches got visible labels;
  - errors: each invalid field carries `aria-invalid` and `aria-describedby` to its message (also in
    `TranslationsPanel`, story blocks, triggers, and every create dialog); fields that were marked only by a red
    border now show their message (map name, initial view, all four bounds; floor plan name); the editor's error
    summary lists each error as a button that moves focus to its field (`ErrorSummaryItem.path`); create dialogs
    move focus to the first invalid field (`lib/focus.ts`);
  - not by colour alone: `StatusChip` puts a symbol before every status word (✓ active, ○ draft, ▪ archived,
    ✎ pending changes); `TranslationDots` shows ✓ / ◐ / ○ beside each language code; selected option cards show
    a ✓; map markers hidden from visitors carry a ⊘ badge and "hidden from visitors" in the Placed list;
  - keyboard: `AppDialog` keeps Tab inside the open dialog; the reorder ▲/▼ buttons are 24×24 px; floor plan
    markers show a focus ring; the asset picker is a list of `aria-pressed` buttons instead of a half-built
    listbox; a readiness item whose field is not on the page says so instead of doing nothing;
  - rich text: heading level buttons are named "Level 2/3" and a level change or a block move is announced;
  - preview: labelled "Preview: <surface>, <language>", a `tabpanel` tied to the surface tabs, with `lang` set
    and no longer hidden from screen readers;
  - live regions: save and apply progress, and the readiness list after every recomputation, are read out.
- Checked and already met: keyboard alternatives for every reorder (move up/down and position), coordinate
  fields for map and floor plan placements, upload progress bars and announcements, toasts in a live region.
- Not verified with a screen reader or at 200 percent text in a browser; to-do A43.
- Affected specs: `14` §1, §4.

## D-043 (2026-11-02) — End-to-end check of the Content screens, and what it fixed

- Type: verification (owner request "make checks everywhere in the app until now")
- Run: the current backend (285 tests green) on port 8090 against the local stand-ins of `dev/` (Keycloak, Catalogue
  mock, S3 mock) and a fresh PostgreSQL; this build served on port 5180; a scripted Chromium (Playwright) signed in
  as the test curator and drove every Content screen, editor, and create dialog, with axe-core (WCAG 2.2 A/AA) on
  each. Scripts are outside the repository (G-013 stays open).
- Worked as designed: create dialogs with field errors and a duplicate slug; activation with readiness; archive and
  restore; Working Copy save draft, apply confirmation, and apply; triggers offered by surface, QR from the public web
  address with image, link and download; uploads with limits and progress; alternative text required before an image
  activates; map from an area search, placement, keyboard-reachable marker; floor plan from the picker; Guide story
  with text and reference blocks and captions; Route stops; Event dates; Category scope lock; list search, status and
  category filters, keyboard reorder kept after reload; Translations matrix and MuseMind (mock) with the AI marker;
  Preview and Preview in app; offline banner, refused changes and kept form; lost access closes the workspace.
- Fixed:
  - activation refused from a list never opened the editor (D-036): the CMS matched `MISSING_REQUIRED_FIELDS` on the
    problem, but the backend sends `422 VALIDATION_ERROR` and puts that code on the field errors (`07` §15). New
    `ApiError.hasCode()` looks at both; used for `MISSING_REQUIRED_FIELDS`, `DEFAULT_LANGUAGE_INCOMPLETE`,
    `NOTHING_TO_TRANSLATE`, and `RESOURCE_NOT_EDITABLE`, which had the same mismatch;
  - focus on the first missing field waits up to a second for the form, which may still wait for the languages;
    the Route "Stops" card is a focus target (`data-path="stops"`);
  - keyboard reorder: list ▲/▼ buttons are disabled while the order saves, which dropped focus; focus returns to the
    moved row's button, or its counterpart at the end of the list; the same for Route stops, Guide blocks, and
    paragraphs in a story;
  - contrast (`14` §4, 4.5:1): muted text `#6b7280` → `#5d636f` (4.39 → 5.49 on the canvas); amber `#9a6200` →
    `#855400`; teal `#0f7a6e` → `#0c6d62`; list row details and menu group headings one grey darker; links inside the
    trigger notes underlined;
  - the hidden file inputs of upload, picker, and Replace are named; the deferred "AR scan target" chip states its
    reason in text instead of a tooltip; "· editing" in the Translations card no longer wraps.
- Left open (to-do list): the UNICHE gradient on "New …" buttons gives white text 1.3–3.9:1, a design decision;
  outside Content, the project picker and Dashboard show "Organisation 5d1e7a52" and "—" for the dates, and the
  Surfaces error lists the raw path `surfaces[0].configuration.publicBaseUrl`.
- Noted, unchanged: triggers save before their Resource so a refused trigger stops the save; when the Resource is
  then refused (an archived Place, for example), the triggers are already saved, and saving again does not
  duplicate them.
- Affected specs: `07` §15, `12` §3–§5, `14` §4.

## D-044 (2026-11-03) — Organisation names and Project dates; Surfaces errors by label; triggers put back on a refused save

- Type: fix (owner request "fix A47, A48, A50", to-do list)
- Organisation names (A47): the picker and Dashboard read `GET /api/v1/organizations`, the backend's relay of the
  Catalogue (`02` §11, `07` §14; backend D-039), instead of showing `Organisation <id prefix>`; an
  organisation the relay does not name, or a relay that fails, still shows the placeholder so the picker opens.
  The Project's `createdAt` and `updatedAt` come from the Catalogue through `ProjectResponse` and fill "Created",
  "Last updated", and "updated …" in the picker. The `dev/` Catalogue mock serves `GET /api/v1/organisations`.
- Surfaces (A48): the error summary names the field ("Public web address: …") instead of the API path
  `surfaces[0].configuration.publicBaseUrl`; the message at the field is unchanged.
- Triggers (A50, owner decision "fix"): the editors of Places, POIs, Routes, Guides, and Events save through
  `saveWithTriggers`. The triggers still go first, so a refused trigger stops the save; when the Resource, or its
  working copy, is then refused, the triggers are put back as they were: new ones archived, removed ones restored
  to their status, edited ones given their settings again. A save that failed changes nothing, matching the "not
  saved" message. Putting back is best effort; when it fails too (connection lost), the next save repairs the rows,
  as before. The working-copy path uses a new `around` hook of `useResourceEditor`.
- Affected specs: `02` §11, `03` §14, `07` §14–§15, `12` §3–§4.

## D-045 (2026-11-04) — Create a Project steps 2–3, initialization, and resume

- Type: feature (owner request "do whatever is needed", to-do A51; outside the Content menu)
- Context: Create a Project stopped after step 1 because the backend had no Templates and no `POST /initialize`;
  backend D-040 added them (Templates with style presets, initialization, theme, settings).
- Decision, following `12` §4 and the mockup:
  - step 1 creates the Project in the Catalogue as before, then the page stays open at step 2 with `?resume=<id>`;
  - step 2 offers the ACTIVE Template versions (name, version, description, surfaces) and the style presets as
    tiles drawn in their heading font on their primary colour, with background and ink dots and their corner
    shape; the Template's `defaultStylePreset` is "Suggested" and the selection follows the Template until the
    author picks a style; a small preview shows the Home Page with the Project name; "Continue" confirms;
  - step 3 is a disabled fieldset until then: languages (the Template's defaults, add from the known list, make
    default, remove) and the surfaces among the Template's `supportedSurfaces`; a summary precedes "Initialize";
    empty languages or surfaces are refused before sending; field errors of `initialize` are listed by label;
  - "resume initialization": the picker and the header switcher read each listed Project with
    `GET /projects/{id}` (the listing relays the Catalogue and carries no local state, backend D-040, Q-020) and
    lead a Project with `initialized` false to step 2 with its current languages and surfaces; the Dashboard of
    such a Project says so with the same link; a resumed Project already initialized opens its Dashboard;
  - the ink on a preset's primary colour is chosen by the CMS by contrast (backend Q-022); preset fonts load from
    the same font service as the CMS.
- Also: the Languages screen called its count "places and points of interest"; the backend counts every content
  kind, now including the Template's Categories, so it reads "content items".
- Not done: the theme editor (App settings → Appearance), Pages and Navigation (backend M6), activation (backend
  M2b).
- Affected specs: `04` §3–9, `12` §3 Project picker, §4 Create a Project.

## D-046 (2026-11-04) — Previews in the Project's theme

- Type: implementation (owner request 2026-11-04, the mockup's themed preview)
- Decision: "Preview in app" of the Resource editors and Visitor app → Preview (also "Open in new tab") draw in the
  Project's theme: `GET /projects/{id}/theme` (backend D-040) gives the effective values (the Template's defaults
  overridden by the Project's), the shell choices, and the logos; font keys resolve to families through
  `GET /templates` and load from the same font service as the style tiles (D-045). `workspace/projectTheme.ts`
  turns them into CSS variables on the device frame (primary and its ink, accent for small headings only where the
  primary reads as text on the background at 4.5:1, a tint, muted text kept at 4.5:1, border, background, text,
  heading and body fonts, corner radius, density as a spacing factor) and caches a Project's theme for 30 seconds.
  The shell follows `04` §11: search in the header or off, the language switcher in the header, the footer, or off,
  a bottom bar or a burger menu on mobile, tiles or a header menu on a kiosk's Home. The default menu's labels
  follow the previewed language (Greek and English, English otherwise) until Navigation exists (M6). A Project
  that is not initialized has no theme (`409`) and keeps the CMS default; the footnote names the style.
- Why: the mockup shows the preview in the Project's style; the theme exists since D-045, its editor does not
  (to-do A52, outside Content).
- Alternatives: wait for the visitor runtime (`11`), which will draw the theme itself.
- Affected specs: `04` §9–11; `12` §3 Preview; `14` §2.


## D-047 (2026-11-05) — A save that stops after the Resource's own fields keeps their new version

- Decision: a DRAFT save of a Place, Point of Interest, Route, Guide, or Event writes its own fields first and then,
  in further requests, its Category, stops, blocks, occurrences, and media. When one of those later requests fails,
  `completeSave` (`platform/api.ts`) reads the Resource back and throws `PartlySavedError`; the editor takes the new
  version, keeps the form as it is ("Unsaved changes"), and shows "The <kind> was saved only in part" with the
  reason. Saving again sends the rest on the new version.
- Why: the editor kept the old version, so the next save met the author's own earlier write as "Someone else changed
  this place" (owner report 2026-11-05: a backend without Place media, D-041, refused the images after the fields
  were saved).
- Alternatives: one request per save, which needs the backend to take every child list in the update body (as the
  working copy does); rolling the fields back, which can itself fail.
- Affected specs: `03` §1 (version and optimistic locking); `12` §3 editors.

## D-048 (2026-11-09) — The Place editor crops an ACTIVE linked map through its pending changes

- Decision: "Edit map area" in the Place editor works on an ACTIVE map too. The crop is saved into the map's working
  copy, on top of what is already pending there (the copy's `version` and `baseVersion`), never onto the live map.
  While the map has pending changes the Place editor shows the map as it would read after apply, says that visitors
  still see it as it was, and offers "Apply map changes"; discarding stays in the map editor. An ARCHIVED map is
  not cropped here.
- Why: owner request (A56, 2026-11-04) after D-041's in-place crop of DRAFT maps; an ACTIVE Resource changes only
  through its one working copy (`03` §1).
- Alternatives: apply at once on save, which would also make live whatever else was pending on the map; send the
  author to the map editor (the previous behaviour).
- Affected specs: `03` §1 and §7; `12` §3 Place ("Open map"), Maps editor.

## D-049 (2026-11-09) — Content follows the Project settings: switched-off kinds, trigger types, Event timezone

- Decision: the CMS reads `GET /projects/{id}/settings` (backend D-040; `workspace/projectSettings.ts`, cached for
  30 seconds). A content kind whose capability is off stays in the menu, greyed with an "off" pill and the reason
  ("Events: disabled in App settings → Features", or "not offered by this Project's Template"), as the mockup's nav
  does: Points of Interest `POI_EXPLORATION`, Routes `ROUTES`, Guides `GUIDES`, Events `EVENTS`, Maps & Floor Plans
  when both `MAPS` and `FLOOR_PLANS` are off; Places and Categories have no capability. In "How visitors reach it",
  QR code is greyed while `QR_TRIGGERS` is off and Bluetooth beacon and geo-proximity while `LOCATION_TRIGGERS` is
  off, with the reason and a link to App settings → Features; an existing trigger of such a type says visitors
  cannot use it. Event times are typed, listed, and previewed in the Project timezone; without one, the browser's,
  and the editor says which. Without readable settings (a Project not initialized) nothing is greyed.
- Why: `12` §3 (lines 103-104, 157), `03` §2 and §15; to-do B2, unblocked by backend D-040.
- Alternatives: hiding switched-off kinds (the spec says greyed, not hidden); blocking their screens (authors may
  prepare content before switching a capability on).
- Affected specs: `03` §2, §14, §15; `12` §3.

## D-050 (2026-11-10) — The Place editor links an ACTIVE map or floor plan through its working copy

- Decision: choosing an ACTIVE map or floor plan in the Place editor's "Map" / "Floor plan" field, or unlinking an
  ACTIVE one, saves the change of `placeId` into that map's or plan's working copy (its live fields and children,
  with the new Place) and applies it at once, as the field promises ("linking applies at once") and as a DRAFT one
  is re-saved. One that already has pending changes is refused before anything is touched, naming it: applying
  would make those changes live too. If the apply is refused (for example by the readiness check, backend D-037),
  the copy that held only the link is discarded again and the reason is shown.
- Why: owner request 2026-11-10 (to-do B8); an ACTIVE Resource changes only through its working copy (`03` §1),
  and the Place editor refused ACTIVE maps and plans with "open the map, change its place, and apply the changes".
- Alternatives: leave the link pending with an "Apply" button like the crop (D-048), which would leave the field
  showing the old link until applied; apply on top of other pending changes (makes someone's unfinished edit live).
- Also: durations (filled in by the backend since its D-043) are shown as whole seconds played, as the browser's
  player counts them, instead of rounded (a 3.5 s file read 00:04 beside a player at 0:03).
- Affected specs: `03` §1, §7, §8; `12` §3 Place.

## D-051 (2026-11-10) — The first Playwright and axe tests

- Decision: `@playwright/test` 1.65.0 and `@axe-core/playwright` 4.14.0 (dev dependencies, added through Windows
  pnpm), `playwright.config.ts`, and `e2e/` with the first tests, from the scripts behind F9 and F10:
  - they run against a stack started by hand (the `dev/` stand-ins, the backend, the CMS; `e2e/README.md`),
    configured by `CMS_URL`, `API_URL`, and `IDP_URL`; one worker, no retries (AGENTS.md §11: never silently
    retry);
  - one sign-in through the local Keycloak's login page, whose session the tests reuse; test data through the
    backend API with a password grant of the local `iguide-web` client, never the live realm. Each file creates
    and initializes its own Project (Greek default, English, web), so a test never depends on earlier data;
  - axe with the WCAG 2.0 and 2.1 A and AA rules on every state a test reaches, once nothing on the page is
    `aria-busy`; a violation fails the test with its rule and elements;
  - coverage: the eight Content lists with their create dialogs from the keyboard; the Place editor from creation
    through pending changes and apply; a recording's duration; linking an ACTIVE map (D-050);
  - `make e2e` and `pnpm test:e2e` run them; the TypeScript of the tests is checked by `vue-tsc -b`
    (`tsconfig.node.json`). `e2e/.auth/`, `test-results/`, and `playwright-report/` are not committed.
- Found by the first run: every Content list's loading skeleton, the workspace's, and the editor's carried an
  `aria-label` on a plain `div`, which ARIA does not allow (`aria-prohibited-attr`). They are now `role="status"`
  regions, so a screen reader also hears "Loading places". The same skeletons outside Content (Home, Translations,
  Languages, Surfaces, Overview, Preview) are left for their own item (to-do A58).
- Why: owner request 2026-11-10 (to-do A49); AGENTS.md §8, §11; GAPS G-012, G-013.
- Alternatives: Vitest component tests first (they do not see the real backend or axe on a real page); starting the
  stack from Playwright's `webServer` (the stack is three services and Docker; a later CI item, G-014).
- Affected specs: `14` §1, §4; `12` §3; `08` §Companion repositories.

## D-052 (2026-11-10) — Loading placeholders and the Project picker pass axe

- Decision: the labelled loading placeholders of Home, Translations, Surfaces, Overview, and Preview get
  `role="status"`, like the Content ones of D-051; those of Languages, the Project switcher, and Create a Project
  carry no label and needed nothing. The Project picker's organisation headings move from `text-gray-400` (about
  2.5:1 on white, found by the new test) to the muted text colour (about 6:1). `e2e/screens.spec.ts` adds axe on
  the picker and the five screens once loaded, and on the loading state of every Content list and those five
  screens, with the backend's reads held back until axe has run.
- Why: owner request 2026-11-10 (to-do A58, from D-051); `14` §2 (4.5:1), §4.
- Alternatives: dropping the labels (a screen reader would then hear nothing while a screen loads).
- Affected specs: `14` §2, §4; `12` §3.

## D-053 (2026-11-10) — The brand gradient deepened for white text

- Decision: the `brand` button (every "New …" and "Upload" call to action) keeps the UNICHE pink, purple, teal
  gradient with deeper stops, `#b3156f` → `#7b3aa8` → `#0b6f7c`, so white text has 5.9:1 to 7.0:1 on every part
  of it (before: `#f832a4` → `#b05fd6` → `#29f8fd`, 1.3:1 to 3.9:1). The text shadow that tried to compensate is
  gone. `expectGradientTextContrast` in `e2e/support/a11y.ts` samples every text-bearing gradient on a page, at its
  stops and halfway between them, because axe does not measure gradients; it runs on every Content list.
- Why: owner decision 2026-11-10 (to-do A46: darker gradient over dark text or a solid button); `14` §1 (WCAG 2.1 AA,
  1.4.3), §4.
- Alternatives: near-black text on the bright gradient (5.2:1 and up, less like the mockup); the solid primary
  colour (11.3:1, loses the brand look).
- Affected specs: `14` §1, §4; `12` §3.

## D-054 (2026-11-10) — The CMS reflows at 200% zoom and at 320 CSS pixels

- Decision: the application shell no longer has a minimum width of 820 CSS pixels, which made every screen scroll
  sideways at 200% zoom on a laptop and at 320 pixels:
  - the header wraps; below 768 pixels the user's name is read by screen readers only, next to the initials;
  - below 768 pixels the workspace menu is a "Menu" disclosure button (`aria-expanded`, `aria-controls`) above the
    page, closed again when a section opens, instead of the fixed 236-pixel column;
  - the page padding narrows from 28 to 16 pixels on small screens;
  - data tables keep their columns and scroll inside their own box, the two-dimensional exception of 1.4.10.
- Tests (`e2e/zoom-and-structure.spec.ts`, the automatable half of to-do A43): every Content list and editor at
  700 × 450 (200% of 1400 × 900) and at 320 × 256 keeps its title and main action reachable without the page
  scrolling sideways, naming the element that sticks out when it does; every Content list and editor has one main
  landmark, the navigation, one level-1 heading, and no skipped heading level. The test that found the overflow
  failed on all sixteen screens before the change and passes after it.
- Not automated: listening with NVDA and checking reading order and announcements by ear stays with the owner
  (A43).
- Why: `14` §1 (CMS conforms to WCAG 2.1 AA, "usable at 200 percent text scaling"; 1.4.4, 1.4.10); to-do A43.
- Alternatives: a minimum width with a "use a wider window" notice (fails 1.4.10); a hamburger menu at every width
  (hides the menu on desktop for no gain).
- Affected specs: `14` §1, §4; `12` §3 (workspace navigation).

## D-055 (2026-11-11) — The Navigation editor and the menus in the previews

- Decision: Visitor app → Navigation is a screen of its own (`views/workspace/navigation/NavigationView.vue`) over
  the backend's `/navigations` (backend D-046), as `12` §3 "Navigation editor" describes:
  - two tabs, "Main menu" (PRIMARY) and "Footer links" (FOOTER), each with its item count; a menu that does not
    exist yet is created with the first item added to it;
  - the main menu is a tree, rows indented by depth, the level read out to screen readers; footer links are flat;
  - "+ Link" opens the Resource picker (Places, Points of Interest, Routes, Guides, Events; kinds whose capability
    is off are listed, disabled, with the reason, D-049); "+ Heading" (main menu only) asks for the
    default-language label a heading needs (backend D-046);
  - each row shows the label in the chosen language ("Labels in"), or notes that it uses the target's title; the
    target, its status, and a warning when visitors will not see the item (target not active, capability off,
    heading without a default label);
  - per row, keyboard first (`14` §4): move up and down, set the position among the siblings, move under the item
    above and out one level (main menu); drag and drop among siblings as an addition; "Labels" opens one field
    per language inside the row; "Change target"; "Remove", which asks first when items sit under it;
  - every action saves at once (menus have no lifecycle or pending changes) and is announced; a stale view reloads
    with a warning;
  - a preview on the right draws the menus in the Project's theme, mobile first (bottom bar or burger, as the
    shell says) with the web frame next to it.
- The Guide editor's inline reference picker became `components/ResourcePickerDialog.vue`, used by both editors.
- `PreviewApp` takes optional `menu` and `footer` entries (`workspace/navigationMenu.ts` builds them, labels in the
  previewed language, else the target's title, `03` §13): once the main menu has items it replaces the default
  menu in the header, the burger, and the bottom bar, an item with items under it opens them, and footer links show
  above the footer. Visitor app → Preview, its new-tab view, and the Navigation editor pass them; an entry whose
  target the mode does not show is left out, as the runtime leaves out dead entries. Without a main menu the
  default menu still stands in.
- The Overview's Navigation step shows the item counts and links to the screen.
- Tests: `e2e/navigation-editor.spec.ts` (a heading, two links moved under it and reordered by keyboard, a label per
  language with the title fallback, the preview drawing the menu, a footer link, a heading removed with what is
  under it, axe on each state), `e2e/guide-reference.spec.ts` (the shared picker in the Guide editor), and the
  Navigation screen in `screens.spec.ts` and `zoom-and-structure.spec.ts`. The structure test leaves out the
  stand-in app inside a preview frame (`data-preview-frame`), which has its own page outline as the iframe of `12`
  §3 will; its `settle` now waits for the title before it checks that nothing is loading.
- Why: owner request 2026-11-11 (to-do B15); `12` §3, `03` §13, `13` "Moving through content", `14` §4.
- Alternatives: editing the whole tree in a form with one Save (every other live-saved screen saves per action, and
  a save of the whole tree would conflict with any concurrent edit); a tree widget with `role="tree"` (arrow-key
  semantics that buttons per row make unnecessary).
- Affected specs: `03` §13; `12` §3; `13`; `14` §4.

## D-056 (2026-11-11) — "Preview in app" opens as a pop-up

- Decision: in every Resource editor, "Preview in app" opens the preview (D-014) in a pop-up over the editor
  ("Preview in app: <title>", closed by Close, Escape, or the backdrop, focus back on the button) instead of expanding
  in the side column. It still draws the live form, unsaved changes included, on Mobile, Web, or Kiosk.
- Amended the same day (owner request): the pop-up fills the window (`AppDialog` `fullscreen`), Close sits at the top
  right next to the title, and nothing in the dialog scrolls. It was then polished in an /impeccable critique loop
  (screenshots of the owner's data at 1400, 1920, 1024, and 390 wide; independent reviews scored it 24, 30, 29, 29,
  31 of 40 over the rounds):
  - the screen is never drawn above 100% (a larger drawing misleads about legibility), and the toolbar says what is
    judged ("Phone 390 px · 82%");
  - "Fit" shows the whole device, "Fit width" draws it at the stage's width (at most 100%) with its own screen the only
    thing that scrolls; a phone starts in Fit, a browser or kiosk in Fit width, and each keeps its choice while the
    pop-up is open;
  - the devices read as devices: a phone and a kiosk (now 1080 x 1920) bezel, the browser bar, a shadow kept clear of
    the stage edge;
  - a fade and a "Scroll the screen for more" button (outside the scaled screen, so legible at any zoom) say the screen
    continues; the screen itself is focusable and scrolls by keyboard;
  - the surface tabs are 12-pixel, 30-pixel-tall controls with arrow-key, Home, and End movement and a focus ring; the
    pop-up opens on the chosen tab, not on Close; "Shows unsaved changes" is a badge in the toolbar; the toolbar keeps
    its rows when switching screens on a narrow window;
  - the footnote says the language follows the editor's language tab, and names the red dashed outlines only when a
    text is missing; "Play" and "Play video" follow the previewed language; the back arrow flips for right-to-left.
- Found by the e2e suite while checking it: the start-up screen's "Checking your UNICHE session…" was grey text below
  4.5:1 on its background (now `#4b5563`), and `media.spec.ts` waited for any "uploaded" text, which the counter
  shows as "0 of 1 uploaded" while the file is still on its way (it now waits for "1 of 1 uploaded").
- Why: owner request 2026-11-11; the side column was too narrow to read the Web and Kiosk screens.
- Alternatives: a wider side column (squeezes the form); a separate tab (the new-tab view of Visitor app → Preview
  already exists and shows saved content only).
- Affected specs: `12` §3 Resource editors, Preview; `14` §4.


## D-057 (2026-11-11) — The Place setting follows the type and is no longer shown

- Type: spec-deviation (owner request 2026-11-11: "I shouldn't be given the option to switch between indoor and
  outdoor"; QUESTIONS.md Q-006; amends D-030)
- Decision:
  - the "New place" dialog and the Place editor's "Place setup" no longer show the Indoor / Outdoor cards; the steps
    are renumbered (dialog: 1 · Level, 2 · Title; setup: 1 · Level, 2 · Map or Floor plan); the editor subtitle and
    the Places list badge show the type only;
  - the API still takes `environment` (`03` §5), so the CMS derives it: Building, Floor, and Room are `INDOOR`
    (floor plan), Region, Destination, Site, and Area are `OUTDOOR` (map), Other keeps the setting it has
    (`settingForType` in `views/workspace/places/placeTree.ts`); an unchanged type keeps the saved setting, so older
    Places save unchanged;
  - a new top-level Place is `OUTDOOR` with type Area; a new sub-place takes its parent's setting (an indoor parent
    gives a Room); changing the type in Details changes the setting on save, after which the link step follows it;
  - while a map or floor plan is linked the type list offers only the types of the saved setting, with "unlink the
    map / floor plan first" under it; a refused `environment` is shown at the type.
- Why: the owner wants the choice off the screen; the type already says whether a place is indoors.
- Alternatives: derive it from the link (needs the setting saved before a link can apply, so it cannot be the
  source); a fixed `OUTDOOR` (indoor places could never use a floor plan).
- Affected specs: `12` §3 Place; `03` §5.

## D-058 (2026-11-11) — Breadcrumbs replace the editors' back link

- Decision: every Resource editor (`EditorShell.vue`) opens with a breadcrumb trail, "Places › Acropolis", instead of
  the prototype's "← Places" link. `AppBreadcrumbs.vue` is a `nav` "Breadcrumb" with an ordered list; the section
  keeps the link's purple bold 12px look, a drawn chevron separates the crumbs (flipped for right-to-left, hidden
  from screen readers), and the current Resource is muted, `aria-current="page"`, and truncated with an ellipsis
  (full title in a tooltip) so the trail stays on one line at 320 CSS pixels. The Resource's crumb appears once it
  loads; while loading or on error only the section link shows.
- No parent Place in the trail: the sidebar sections, not the Place tree, are the CMS's hierarchy, and a POI's Place
  is a field it can change in the same form.
- Why: owner request 2026-11-11 ("make the back button look prettier, maybe with breadcrumbs").
- Affected specs: `12` §3 Resource editors; prototype `iGuide CMS.html` (D-004, D-023).

## D-059 (2026-11-11) — "Preview in app" is the prototype's pop-up card

- Decision: replaces the full-window pop-up of D-056 (its unsaved-form, surface-switch, focus, and labelling rules
  stay). As in the prototype, "Preview in app" opens a card below its button, right edges aligned, at most 560px wide
  and as tall as the window allows (`AppDialog` `popover`): a sticky header ("In the app", Mobile / Web / Kiosk as one
  segmented pill, Close ✕), the screen on a grey stage, and a note on what it shows (unsaved changes, language,
  approximation). The backdrop is clear; a click outside, Escape, or Close shuts it, and focus returns to the button.
- Departs from D-056: the screen is drawn unscaled at the card's width (a phone at most 390px) and as tall as its
  content, the card scrolling, as the prototype does; so Web and Kiosk show their wide layout at the card's width, not
  a 1280 or 1080 screen scaled down, and the Fit / Fit width zoom, the size line, the browser bar, and the bezels are
  gone. The new-tab Visitor app → Preview still draws the real screen sizes.
- Why: owner request 2026-11-11 ("'preview in app' as pop up. Make it look like the one in the cms.html").
- Affected specs: `12` §3 Resource editors, Preview; `14` §4; prototype `iGuide CMS.html` (D-004).

## D-060 (2026-11-11) — Workspace pages fill the main area

- Decision: every workspace page's frame fills the main content area, as the list pages do. The Resource editors drop
  the 1090px cap and their form column grows (`minmax(0,1fr)` beside the 360px side column); the Dashboard readiness
  and setup cards, App settings → Languages and Surfaces, and the "Not available yet" section card drop their
  760/860/640px caps. Reading measures stay inside pages: page subtitles (760px), help text, and single short inputs
  (the Surfaces web address, 560px); error alerts keep 640px; device frames in Preview and Navigation keep their sizes.
- Departs from the prototype's 760px form column and 760–900px content caps (D-004).
- Why: owner request 2026-11-11 ("Some pages aren't displaying in full width. Please fix this.").
- Affected specs: prototype `iGuide CMS.html` (D-004); `12` §3 Resource editors.

## D-061 (2026-11-11) — Content list filters sit in a "Filters" menu

- Decision: every Content list with filters (Places, Points of Interest, Routes, Guides, Events, Categories, Media)
  keeps only its search field (and Media's Grid/List switch) in the toolbar. Status, Category, Featured, "Search in",
  Applies to, and Media type move into a shared "Filters" popover (`ListFilterMenu`, radix-vue Popover, modal: focus
  moves in, Tab stays inside, Escape or outside click closes it and focus returns to the button). The button counts
  the filters in force; each shows beside it as a removable chip ("Status: DRAFT ×"), with "Clear all" beside two or
  more and "Clear filters" in the popover, so no filter is ever hidden. Single-choice filters are radio groups drawn
  as pills with a check mark (`FilterChoiceGroup`); Featured is a checkbox. Maps & Floor Plans has no filters and is
  unchanged. The reorder note stays in the toolbar.
- Departs from the prototype's filter chips beside the search field (AGENTS.md §6, D-004).
- Why: owner request 2026-11-11 ("The filters need to be 'tucked away a bit.' Let's put them inside a dropdown menu.").
- Affected specs: `12` §3 Content library; `14` §4; prototype `iGuide CMS.html` (D-004).

## D-062 (2026-11-11) — Fixed header and menu, only the page scrolls

- Decision: the shell fills the viewport (`100dvh`); the header and the workspace menu stay put and only the page's
  `<main>` scrolls (the menu scrolls on its own when its items overflow). A route to another path starts the new page
  at its top; a query-only change (list filters) keeps the position. A "Skip to content" link, first in the tab
  order, focuses `<main>`. Below 768 pixels the Project switcher takes its own row and "Manage members" and "Help"
  move into the avatar menu, so the fixed header stays two rows; the opened "Menu" disclosure is at most 55% of the
  viewport height and scrolls itself. A viewport lower than 420 CSS pixels (phone held sideways, the 320 by 256
  reflow check) scrolls as one document, header included, so the header never takes most of the screen.
- Departs from: nothing in `12`; the prototype's fixed header (AGENTS.md §6) now also holds when the page scrolls.
- Why: owner request 2026-11-11 ("The top bar and navigation should be static, and only the content should be
  scrollable.").
- Affected specs: `12` §3; `14` §1, §4 (1.4.10 reflow, 2.4.1 bypass blocks).

## D-063 (2026-11-11) — The Route editor draws its stops on the map of their Place

- Decision: the Stops card of an outdoor Route shows the geographic Map of the Place its stops belong to, on
  OpenStreetMap tiles, with the stops as numbered pins joined in stop order (back to the first for a loop). The Map
  is found through the stops' Points of Interest: of their Places and those Places' ancestors, the one with a
  non-archived Map covering the most stops, the closest Place on a tie, an ACTIVE Map before a DRAFT one. The Map's
  area stays clear and the rest is lightly dimmed; the view fits the area and every stop, and stops outside the area
  are listed. Without such a Map the tiles are framed on the stops; without stops an empty state says the map opens
  with the first stop. An indoor Route keeps the schematic drawing. `GeoMapCanvas` gained an optional `frame`.
- Departs from: the prototype's schematic grid drawing of the Route (`RouteMap`, D-004).
- Why: owner request 2026-11-11 ("In the Routes section, display a map of the place and, on top of it, the points
  selected by the user, along with their connections.").
- Affected specs: `12` §3 Route; `09` §22 (public OpenStreetMap tiles, prototyping only).

## D-064 (2026-11-11) — CMS maps use the OpenMapTiles "OSM Bright" style

- Decision: every CMS map (Map editor, new-map dialog, location picker, Route map, preview maps) draws the
  OpenMapTiles "OSM Bright" style, served without a key by OpenFreeMap (`https://tiles.openfreemap.org/styles/bright`)
  and rendered as vector tiles by MapLibre GL inside Leaflet (`maplibre-gl` 6.17.0, `@maplibre/maplibre-gl-leaflet`
  0.1.4, both pinned). One module, `src/components/map/basemap.ts`, adds it; the MapLibre worker is bundled by Vite
  (`?worker&url`). Without WebGL the map falls back to the OpenStreetMap raster tiles. Markers, lines and areas stay
  Leaflet layers above it.
- Departs from: the public OpenStreetMap raster tiles of AGENTS.md §5.
- Why: owner request 2026-11-11 ("use bright theme from openmaptiles for the maps"). OpenFreeMap needs no API key, so
  no new runtime configuration; MapTiler's hosted Bright would need one.
- Affected specs: `09` §22 (tiles remain a prototyping choice; production tiles are still open there).

## D-065 (2026-11-12) — Guide story as one list of elements; no summary, media or triggers on the Guide editor

- Decision: the Guide editor's story is one ordered list of elements: paragraph, heading (H2/H3), image, and
  reference. Each is added at the end or after any element ("+" on its row), and moved by drag, the arrows, or its
  position select. The list is shared by every language (texts and captions per language, an image the same asset in
  all). The API shape stays as D-031: loading spreads every TEXT block into its nodes, aligning the languages node by
  node; saving joins each run of consecutive non-reference elements into one TEXT block, a language with nothing in
  the run sending no text, otherwise every element keeping its place (untranslated as blank text, which the backend
  accepts, D-038) so the languages line up when read back. `src/views/workspace/guides/guideElements.ts` holds both
  directions. The Guide editor no longer shows the Summary field, the "How visitors reach it" card, or the media slots
  (primary image, gallery); a Guide's existing summary, triggers and media bindings are kept as loaded and saved
  unchanged, and the preview still draws the media visitors see. Triggers stay reachable from the Points of Interest
  side. The Translations panel counts the title and the story only.
- Departs from: `12` §3 Guide (summary, media slots and triggers in the Guide editor); D-031's two-level editor
  (TEXT blocks holding their own paragraph list).
- Why: owner request 2026-11-12 ("the selection of text and references should be handled along with the other
  elements … insert them anywhere in the guide and move them around … remove 'How visitors reach it' … remove the
  summary below the title and the option to add media. This applies only to the Guides page.").
- Affected specs: `12` §3 Guide; `03` §11 (unchanged API).

## D-066 (2026-11-12) — The mouse wheel outside the "Preview in app" card scrolls the editor

- Decision: the pop-up card's clear backdrop (D-059) still closes the card on a click, but the mouse wheel over it
  scrolls what lies underneath: the nearest scrollable area that can still move that way, skipping text fields, so
  the editor's page moves while the card stays open, kept on screen, and the wheel inside the card scrolls only the
  card. Controls under the backdrop stay unreachable while the card is open, as before.
- Departs from: D-059 (the backdrop held every pointer event).
- Why: owner request 2026-11-12 ("When I click 'Preview in App', I want to be able to scroll to the previous page if
  I move the mouse outside the dialog box.").
- Affected specs: `12` §3 (Preview in app); `14` §4 (the card keeps its focus trap and Escape).

## D-067 (2026-11-10) — Vite+ toolchain, Node 26, pnpm 11

- Type: implementation
- Decision:
  - the CMS builds with Vite+ 1.5.1 (`vp`), set up by `vp migrate --no-agent --no-editor --no-hooks`:
    `vite` is aliased to `voidzero-dev/vite-plus-core` through the catalog in `pnpm-workspace.yaml`,
    `vite.config.ts` imports from `vite-plus`, and the scripts call `vp dev`, `vp build`, `vp preview`;
  - Node 26.13.0 is pinned in `.node-version` and pnpm 11.1.1 in `packageManager`; `vp` (and mise, when it
    reads `.node-version`) installs exactly these, so a dev box, CI, and the container build use the same
    versions;
  - `package-lock.json` is removed, as planned by D-007; `pnpm-lock.yaml` stays the only lockfile;
  - pnpm 11 fails an install on a dependency build script that is neither allowed nor refused, so
    `pnpm-workspace.yaml` refuses `vue-demi`'s (`allowBuilds`): its default build already targets Vue 3;
  - `lucide-vue-next` is removed: nothing imports it, and the package is deprecated;
  - amended by the merge of 2026-11-12: `lucide-vue-next` is kept, since the breadcrumbs, the filter menu, the
    Route map and the Guide story (D-058, D-061, D-063, D-065) import it; this entry and D-068 were D-043 and D-044
    on their branch, renumbered because the main line had used those numbers (Q-007 was Q-006, F21-F29 were F7-F15);
  - Vite+ bundles oxlint, oxfmt, and Vitest, but lint and format are not switched on (`fmt: {}` only); the
    choice against the ESLint and Prettier planned in C0d is Q-007.
- Why: one pinned Node and pnpm for every environment, which the container image (G-015) needs; Vite+ wraps
  the same Vite 8 the CMS already used.
- Not done: `baseUrl` stays in `tsconfig.json` (deprecated in TypeScript 6, removed in 7); it only blocks
  oxlint's type-aware rules, which are off.
- Supersedes: the pnpm 9 version in D-007; the lockfile rule of D-007 stands.

## D-068 (2026-11-10) — Container image: Vite+ build, unprivileged nginx, config.js from the environment

- Type: implementation
- Decision:
  - `Dockerfile` builds on the Vite+ 1.5.1 image (`vp install --frozen-lockfile`, then `vp run build`, so
    `vue-tsc -b` runs in the image build) and serves `dist/` with `nginx-unprivileged` 1.30 as uid 101 on port
    8080; both base images are pinned by tag and digest;
  - `docker/docker-entrypoint.sh` writes `config.js` (`window.__UNICHE_CONFIG__`) at container start from
    `IDP_URL`, `API_BASE_URL`, `PORTAL_URL`, `REALM`, `CLIENT_ID`, `AUDIENCE`; `IDP_URL` and `API_BASE_URL`
    have no default, as in `src/platform/config.ts`; `REALM`, `CLIENT_ID`, `AUDIENCE` default to `uniche`,
    `iguide-web`, `uniche-platform`; `PORTAL_URL` stays optional (D-041);
  - the entrypoint stops the start on a missing value, on characters outside a URL or identifier (the values
    are written into a JavaScript string literal), on an `IDP_URL` or `PORTAL_URL` that is not a bare origin,
    and on an `API_BASE_URL` not ending in `/api/v1`;
  - `docker/nginx.conf`: SPA fallback to `index.html`; `index.html` `no-cache`, `config.js` `no-store`,
    `/assets/` immutable for a year, a missing asset is a 404;
  - `.dockerignore` keeps `.env*` out of the build context, so `.env.local` `VITE_*` values are never baked
    into the bundle.
- Why: one image for every environment (G-015), closing the gap without changing how `src/platform/config.ts`
  reads its configuration.
- Not done: the backend compose `cms` profile (backend repository, backend D-010).

## D-069 (2026-11-19) — Deleting a Project from the Dashboard

- Type: working assumption (owner-instructed placement)
- Decision:
  - a "Delete project" card sits at the bottom of the Dashboard, below the Project details. Only managers of the
    Project's organisation see it (`managesOrganisation`, from `/me/authorization`), which decides only what is
    shown; the backend and Catalogue check the call (AGENTS.md §4.1);
  - the card opens `DeleteProjectDialog.vue`, never deleting directly. It says the visitor app stops at once, that the
    content is kept, and that only a platform administrator can restore the Project from the Platform Portal (`12` §3
    Project picker, decision 2026-10-02). The crimson "Delete project" button stays disabled until the Project name
    is typed exactly (after trimming);
  - the dialog calls `DELETE /projects/{projectId}` (backend `DeleteProjectUseCase`) and stays open, busy, while the
    request runs. An error shows its message and `requestId`, a `403` says only a manager can delete, and a `404`
    counts as already deleted;
  - when the delete succeeds, the Project is dropped from the picker cache (`forgetProject`) and a toast confirms it,
    then the CMS goes to the picker;
  - the dev Catalogue stand-in answers `DELETE /api/v1/projects/{id}` (`204`; `403` for an unmanaged organisation;
    `404` when unknown or already deleted).
- Why: the owner chose the Dashboard (2026-11-19). `12` §3 does not say where deletion lives, and `12` §2 gives it to
  the project manager. Typing the name guards an action the user cannot undo.
- Not done: a Project settings page (rename, delete) if `12` gains one; e2e not yet run (see TRACEABILITY.md).

## D-070 (2026-11-19) — The Dashboard as `12` §3 describes it

- Type: implementation (owner-requested redesign, composition from `12` §3 Dashboard and the prototype)
- Decision:
  - order, as in the prototype: the status card or the getting-started guide, then "Waiting for you to apply", then
    Content (counts and translation bars), then the Project details as a one-row strip, then deletion (D-069). The
    page's primary action is the gradient "Preview";
  - status card: heading, a word chip ("Blocking" / "Ready") so the state does not rest on colour alone, one
    sentence, at most three blocking items written as sentences (`describeIssue`) with a "Fix" link, and one action:
    "Fix first issue" when blocked, "Open preview" when ready. The rest of the blocking items and the warnings are
    in an expandable list. "Content revision N" comes from `GET .../settings`. No eyebrow label above the heading;
  - getting-started guide, shown instead of the status card when every content count is 0. Its five steps follow
    `12` §3. A step is done when Places > 0, Points of Interest > 0, or the main menu has items; Preview is never
    marked done. "Compose a Page" is greyed with "Not available yet" (G-009). The first open available step is
    highlighted (`aria-current="step"`) and holds the one solid action;
  - pending changes: ACTIVE items with a working copy, from the same list reads the Translation workspace uses
    (`loadItems`). Each row has the title linking to its editor, the kind, and when it was last saved. Apply, and
    Discard (confirmed), work in place. A refused apply shows its message, the request id, and a link to the
    editor. Media is left out because it has no working copies;
  - content counts: active plus draft per kind, each linking to its list, zeros greyed. Translation bars: the
    share of counted text fields written per language (`itemProgress`), only once items exist;
  - each panel loads on its own and fails on its own with Try again, so one failing read never blanks the page.
- Not done: the editor's name on pending rows (audit events, backend G-034); latest Deployment Packages (backend
  M8); "Open launch" (Launch screen not built); counts still come from `size=1` list reads until
  `GET .../statistics` exists (`05` §8).
- Why: the owner asked for a friendlier Dashboard and chose the spec's composition (2026-11-19). The old screen
  showed facts about the Project instead of what to do next.

## D-071 (2026-11-19) — Create a Project as a step bar

- Type: implementation (owner request; the steps, their order, and their rules are unchanged from `12` §4 and D-045)
- Decision:
  - a progress bar with the three steps ("Create the Project", "Template and style", "Languages and surfaces") sits
    above a single step card. Only the current step is on screen, and the bar's fill moves to it. Under 640 px the
    labels shorten and a "Step n of 3" line names the current step;
  - forward only through each step's primary action: "Create Project" (Catalogue write), "Continue" (confirms the
    style; step 3 stays locked until then, as `12` §4 requires), "Initialize". Every step after the first has
    "Back". The bar opens any step already reached;
  - step 1 cannot be undone: once the Catalogue created the Project, going back shows its name and slug read-only
    with "Next: Template and style";
  - a resumed Project (`?resume=`) opens at step 2. Moving between steps puts focus on the new step's heading
    (`14` §4); the bar marks the current step with `aria-current="step"` and says done or not available yet to
    screen readers;
  - the "New project" label above the page title is dropped.
- Why: the owner asked for a stepper instead of three stacked cards, with a way back (2026-11-19).

## D-072 (2026-11-19) — Project → Settings: rename, short summary, delete

- Type: working assumption (owner-instructed; spec change requested as QUESTIONS.md Q-008)
- Decision:
  - a "Settings" item under the Project group of the menu, after Audit log, opens `ProjectSettingsView.vue`
    (route `project-settings`, `/projects/{id}/settings`);
  - one form saves the name and the short summary together with `PATCH /projects/{id}`
    (`{ name, localDescription }`, backend `UpdateProjectUseCase`). The name goes to the Catalogue; the summary is
    `localDescription`, kept by this tool, and an empty one clears it. The slug is shown read-only. The open Project
    is replaced through `useProjectUpdate` (`workspace/currentProject.ts`, provided by `ProjectLayout.vue`), so the
    header switcher and every page show a rename at once;
  - the summary is capped at 300 characters in the CMS with a live counter; the backend allows 2000;
  - non-managers (`managesOrganisation`, display only) see the name, summary, and slug read-only and no delete card;
    the Catalogue refuses their rename anyway (`403`, shown at the form);
  - deletion moves here from the Dashboard (supersedes D-069's placement; the dialog and its rules are unchanged);
  - Create a Project step 1 asks an optional summary. The Catalogue create takes no description, so after the
    Project exists one `PATCH` saves it. If that fails, the steps go on and a warning toast points to Settings. The
    read-only step 1 shows the summary;
  - the Dashboard shows the summary above the Project details;
  - the dev Catalogue stand-in answers `PUT /api/v1/projects/{id}` (rename).
- Why: the owner asked for a Settings section under Project holding rename, summary, and deletion, with the
  summary also on the first card of Create a Project (2026-11-19).

## D-073 (2026-11-19) — The Project slug is made from the name and never edited

- Type: working assumption (owner-instructed; spec change requested as QUESTIONS.md Q-009)
- Decision:
  - Create a Project step 1 has no slug field. The slug is `slugify(name)` (lowercase, accents removed, Greek
    transliterated) and shows under the name as read-only text, with "Made from the name. It cannot be changed
    later: links and QR codes use it.";
  - a name with no letter or digit is refused before sending; a `409` (slug already used in the organisation) asks
    for a different name and clears when the name changes;
  - Project → Settings shows the slug read-only directly under the name, as step 1 does (the backend never
    accepted a slug change, D-072).
- Why: the owner asked that the slug be shown in lowercase under the name and never be editable (2026-11-19).

## D-074 (2026-11-19) — Step 1 of Create a Project stays editable after creation

- Type: implementation (owner request; supersedes the read-only step 1 of D-071)
- Decision:
  - going back to step 1 once the Project exists shows the same form, filled with the Project's name and summary
    (also when resuming). The organisation and the slug are shown but not editable, because the Catalogue fixed them
    at creation;
  - the button reads "Continue" while nothing changed and only moves on; with changes it reads "Save and continue"
    and sends `PATCH /projects/{id}` (as Settings does, D-072) before moving to step 2. A refusal stays on step 1 with
    its message and request id (`403`: only managers of the organisation can rename);
  - steps 2 and 3 keep their choices when going back, as before.
- Why: the owner asked to be able to edit the first card again after going back (2026-11-19).

## D-075 (2026-11-19) — The slug of a new Place is made from its title and never edited

- Type: working assumption (owner-instructed; same rule as D-073 for Projects, spec change requested in Q-009)
- Decision:
  - the "New place" dialog has no slug field. The slug is `slugify(title)` (lowercase, accents removed, Greek
    transliterated) and shows under the title as read-only text;
  - a title with no letter or digit is refused before sending; `DUPLICATE_VALUE` asks for a different title and the
    message clears when the title changes; both are reported on the title field.
- Not changed: the slug field of the Place editor, and the create dialogs of Points of Interest, Routes, Guides, and
  Events, which still let the slug be edited.
- Why: the owner asked to remove slug editing from the "New place" dialog as well (2026-11-19).

## D-076 (2026-11-19) — No creation dialog lets the slug be edited

- Type: working assumption (owner-instructed; extends D-073 and D-075, spec change requested in Q-009)
- Decision:
  - the create dialogs of Points of Interest, Routes, Guides, and Events work like "New place" (D-075): no slug
    field; the slug is `slugify(title)`, lowercase, shown read-only under the title with "Made from the title. Used
    in URLs and QR targets.";
  - a title with no letter or digit is refused before sending; a slug already used asks for a different title, is
    shown on the title field, and clears when the title changes;
  - with D-073 and D-075, every creation flow that makes a slug now derives it: Projects, Places, Points of
    Interest, Routes, Guides, Events. This supersedes the "Not changed" note of D-075 for the dialogs.
- Not changed: the slug fields of the Resource editors (after creation), and the Category code, which is a code and
  not a slug.
- Why: the owner asked for the rule to apply to every creation dialog with a slug (2026-11-19).

## D-077 (2026-11-19) — Typed coordinates always show the pin on the site map

- Type: fix (owner report: latitude and longitude typed in a Point of Interest did not show the pin on its map)
- Causes found (reproduced in a harness with the Point of Interest site map framed on a Place's area):
  - the map framed the area and never followed the fields, so a point outside the visible view was drawn
    off-screen;
  - a decimal comma ("38,6069", as Greek keyboards type it) was not read as a number, so no pin was drawn;
  - on a narrow map the attribution wrapped to two or three lines and covered the bottom of the area.
- Decision (`components/GeoPicker.vue`, `workspace/formFields.ts`):
  - after any change of the coordinates, a pin off-screen or under the attribution moves the map to show it with
    the area (or the current view), never zooming in; a pin already in sight leaves the view alone, so clicking and
    dragging never shift the map;
  - on load, the area is framed together with a saved pin that lies outside it, with room left for the attribution;
  - `parseDecimal` accepts a decimal comma in the coordinate fields and every `optionalNumber` field, for the pin,
    the checks, and what is saved;
  - the attribution on the picker is 10 px on one or two short lines; it stays visible, as the tiles' licence requires.
- Why: the pin must appear exactly at the typed coordinates (owner request, 2026-11-19).

## D-078 (2026-11-19) — The page head stays pinned while the page scrolls

- Type: implementation (owner request; ported from the sticky editor header of the `ux-overhaul` branch, D-089 there,
  not merged: that branch is a separate redesign)
- Decision:
  - every Resource editor (`EditorShell`: Places, Points of Interest, Routes, Guides, Events, Categories, Maps, Floor
    plans, Media) pins its breadcrumb, title, status and pending chips, meta line, and main action (Save or Apply
    changes) to the top of `<main>`; the form, banners, and side column scroll under it;
  - every other workspace page pins its `PageHead` (title, subtitle, status, actions: lists, Dashboard, Settings,
    Overview, Languages, Surfaces, Translations, Preview, Navigation);
  - `workspace/usePinnedHead.ts` keeps `<main>`'s `scroll-padding-top` equal to the head's height, so a field
    focused from the error summary, by Tab, or by an anchor lands below the head, not under it; a border and a soft
    shadow appear once content passes under the head;
  - the head is pinned only from 560 px of viewport height: at 200 % zoom or on a phone in landscape it scrolls with
    the page (WCAG 1.4.10), as the branch did;
  - the head uses `-top-6` against `<main>`'s `pt-6` so no strip of content shows above it.
- Not pinned: the Project picker (Home) and Create a Project, which have no `PageHead`.
- Why: the owner asked that the entity title always stay visible while the rest of the page scrolls (2026-11-19).

## D-079 (2026-11-19) — The CMS scales from the root font size, on Tailwind's scale

- Type: implementation (owner request; departs from the prototype's pixel sizes at laptop widths, by design)
- Decision:
  - root size in `src/style.css`, in percentages so a raised browser default still enlarges text: 100 % below
    1024 px, 87.5 % from 1024, 93.75 % from 1536, 100 % from 1920 px. Laptops, where the CMS is mostly used, get the
    smallest step; phones and tablets keep full size for legibility;
  - text harmonized onto Tailwind's scale, with one added step (`tailwind.config.js`: `text-2xs` 0.625 rem / 1 rem):
    8–10 px → `text-2xs`, 11–12 → `text-xs`, 13–14 → `text-sm`, 15 → `text-base`, 17 → `text-lg`, 19 → `text-xl`,
    22–26 → `text-2xl`; stock line heights;
  - spacing snapped to the 4 px grid, ties rounding down (18 → `4`, 22 → `5`, 26 → `6`, 7 → `1.5`, 9 → `2`, 11 → `2.5`,
    13 → `3`); sizes on the scale use stock classes, others exact rem (`max-w-[47.5rem]`); radii to named steps
    (9–10 px → `rounded-lg`); lengths inside `min()`, `calc()`, `minmax()`, flex and grid shorthands to rem;
  - by hand: `style.css` form and dialog classes, scoped CSS in `WorkspaceNav`, `TriggersCard`, `StoryEditor`,
    `GeoPicker`, list indentation (`depth × 1.125rem`, `× 1.75rem`), dialog widths, map and thumbnail heights;
  - kept in px: border, outline, and ring widths, shadows, underline offsets, 1 px hairlines, Leaflet marker HTML,
    the preview's device simulation (`components/preview/`, `AppPreviewView.vue`, the style mock-up of Create a
    Project), and the popover placement math of `AppDialog`;
  - done by a scripted codemod (1,323 rewrites in 81 files), reviewed rewrite by rewrite; AGENTS.md §6 records the
    rule for new code.
- Consequence: at 1440 px the smallest labels and chips are 8.75 px (`text-2xs` at 87.5 %). If that proves too small
  in use, raising `text-2xs` to 0.6875 rem lifts every micro label at once.
- Why: the owner asked for every element a little smaller, in proportion, sized by screen width, through Tailwind's
  rem classes (2026-11-19).

## D-080 (2026-11-19) — Scaling dissonances found and removed (follows D-079)

- Type: fix (owner report: some components kept their old size and clashed with the rest, such as the menu's group
  labels and the status pills)
- Found:
  - 16 views kept pixel sizes in their own `<style>` blocks (list badges, editor labels, dialog fields, map and route
    editor rows), which the class codemod of D-079 did not reach; converted by a second scripted pass (70 changes) on
    the same mapping: font sizes onto the same steps, padding and gaps onto the 4 px grid, sizes in exact rem;
    borders, shadows, gradients, and media-query breakpoints stay px;
  - category icons drawn at a pixel `width`/`height` and the QR image at 112 px: now in rem;
  - three `text-[13px]` messages around the app preview: `text-sm`;
  - one role on two steps after the mapping split 10 px and 11 px apart: the editor's "Translations" card heading and
    the Overview's "How it fits together" were `text-2xs` beside `text-xs` siblings, now `text-xs`; `.small-label`
    moves to the `.field-label` step (0.75 rem), so a form has one label size and the lighter grey marks the compact
    fields.
- Checked by measuring every visible text element on 16 screens at 1440 px (1,109 elements): all on the seven steps;
  one size per role for section headings (10.5 px), form labels (10.5 px), menu group labels, table heads, and pills
  (8.75 px).
- Note: `text-2xs` exists only once Tailwind has read the D-079 config; a dev server started before that renders
  `text-2xs` text at the inherited size until restarted.

## D-081 (2026-11-19) — Thin, quiet scrollbars

- Type: implementation (owner request: the scroll bars "more minimalistic and thin")
- Decision: every scrollbar in the CMS (`src/style.css`) is 10 px wide with a 4 px rounded thumb (`#d1d5db`,
  `#9ca3af` on hover), a transparent track, and no arrow buttons, through `::-webkit-scrollbar` in Chromium and Safari;
  Firefox gets `scrollbar-width: thin` and the same colour, only where the pseudo-elements are missing, since
  Chromium would otherwise let the standard properties override them. Page titles also step down from extra-bold to
  bold (owner request, same day).
- Why: the system scrollbars of Windows (grey track, arrows) were the heaviest element beside the menu and the page.

## D-082 (2026-11-19) — References in "Preview in app" open their own screen

- Type: implementation (owner request: a reference in the preview should open the page of that Point of Interest)
- Decision:
  - the Guide editor's preview model gives each reference block its target (Point of Interest, Place, Route, Event;
    Pages cannot be opened until they exist), and the Route editor's gives each stop its Point of Interest;
  - `ResourcePreview.vue` draws `ResourceContent` with `navigable`: a reference or stop opens that item's screen
    inside the card, built by `modelFor` from the saved content with drafts included (`loadPreviewData`, loaded once,
    on the first click), in the editor's language; links on that screen open further screens; the header's arrow
    becomes a real Back button (labelled in the previewed language), and the note says a linked item is shown as
    saved;
  - an archived or missing target shows "This item is not in the app" in place of its screen.
- Why: the owner asked for the reference in the preview to be clickable and lead to the item's page (2026-11-19).

## D-083 (2026-11-19) — The workspace menu fits the window without scrolling

- Type: implementation (owner request: the left menu visible in its entirety, without scrolling)
- Decision (`WorkspaceNav.vue`): from 768 px wide the menu is a flex column the height of the window below the
  header; each row (`flex: 0 1 2.25rem`, at least 1.375 rem) and group heading (`flex: 0 1 2.5rem`, at least
  1.375 rem) keeps its usual height while there is room and shrinks in proportion when there is not; the text size
  does not change; the bottom padding drops from 2.5 rem to 0.75 rem. Below the compact minimum (about 520 px of
  window) the menu scrolls as before. The drop-down menu of narrow screens is unchanged.
- Measured: fits at 1920×950, 1440×900, 1366×768 (rows unchanged), 1366×650 (rows 26.6 px), 1280×600, 1024×560
  (rows 22.3 px); scrolls at 900×520 and 1366×480.
- Why: owner request (2026-11-19).

## D-084 (2026-11-24) — The workspace menu folds by group and shrinks to icons

- Type: implementation (owner request with a reference: a sidebar that collapses by section and shrinks)
- Decision (`WorkspaceNav.vue`):
  - each group heading (Content, Visitor app, Project) is a button with a chevron (`aria-expanded`, `aria-controls`)
    that folds its entries; the group holding the current page reopens on every navigation, so the current page is
    never folded away for long;
  - from 768 px a toggle at the top of the menu shrinks it to a 3.5 rem rail of icons (one Lucide icon per entry),
    group headings becoming thin dividers; names stay for assistive technology and show on hover through `title`, with
    the "off" reason for switched-off sections; the width animates unless reduced motion is asked for;
  - the folded groups and the rail are kept in `localStorage` (`iguide.cms.nav`), per browser, and the menu starts
    open when storage is unavailable;
  - D-083 still holds: whatever is open fits the window without scrolling; the narrow-screen drop-down is unchanged
    apart from folding groups.
- Why: owner request (2026-11-24).

## D-085 (2026-11-24) — The workspace menu has no icons and no icon rail

- Type: implementation (owner request: remove the icons from the menu; supersedes the icon rail of D-084)
- Decision: the menu entries are text only; without icons the rail would be empty, so the shrink-to-icons mode and its
  toggle are removed (owner's choice). Folding groups from their headings stays, with the chevron showing open or
  closed; only the folded groups are kept in `localStorage`.
- Why: owner request (2026-11-24).


## D-086 (2026-11-26) — Every map takes the owner's visitor-map design

- Type: implementation (owner request with a design image; the owner chose the new look on every map and the full
  layout in the Map editor and Preview in app)
- Decision:
  - base map: OpenFreeMap "Positron", recoloured as it loads (MapLibre `transformStyle`): pale land, sage parks and
    woods, light blue water, white roads, grey labels; village, hamlet and road names hidden so the pins' own names
    lead. Still a prototyping source (`09` §22, D-064);
  - on every map (Map editor, New map dialog, Place editor, Route editor, Point of interest picker): pins with a white
    ring and centre dot and the name underneath (a Place hollow, a Route stop numbered), a selected pin larger with a
    halo, hidden-from-visitors pins grey with a dashed rim and "⊘" as before; routes as dotted orange lines; Leaflet's
    zoom replaced by white rounded controls (zoom in and out, recentre, full screen); a legend pill of the kinds
    shown; credits on one short line;
  - Map editor and Preview in app (`components/map/VisitorMap.vue`): "Visitor map" eyebrow, the name and "n of m
    places shown"; a "Find a place" list with search beside the map, under it when the map's own width is under 44 em
    (container query, so the phone preview and a narrow column stack alike); All / Points of interest / Routes tabs
    with counts and an "All categories" choice over the map while "Visitors can filter" is on (`13` §2's type and
    Category); picking a row or a pin opens a card with type, name, Category or route facts, "View details" and
    "Directions". In the editor, View details opens the Resource's editor; in the preview, its page (as D-082);
    Directions links to OpenStreetMap directions in a new tab (Q-010). Places always show, whatever the filter;
  - the editor keeps its authoring row above the map (zoom, mode hint, Edit bounds); dragging pins and editing bounds
    are unchanged; a selection that pans the map does not change the initial view;
  - the preview map lists from saved content (points of interest, Categories, routes); the Place editor's preview
    completes its live map from it. The preview loads Categories for this.
- Why: owner request (2026-11-26).

## D-087 (2026-11-26) — A bounded map always fills its frame

- Type: implementation (owner request: "the map fills the entire frame and does not let you zoom beyond the
  boundaries set for the area")
- Decision: in the visitor view (Map editor, Place editor map, Preview in app) the closest a map zooms out is the zoom
  at which its bounds cover the whole canvas (Leaflet `getBoundsZoom(bounds, true)`), not the zoom at which they fit
  inside it; panning stays within the bounds. The frame therefore never shows blank space around the area; where the
  canvas and the area differ in shape, the area's far edges are reached by panning. "Recentre" and the preview's fit
  open at that zoom. The zoom proposed for an initial view (Done after Edit bounds, the Place editor's map area, a new
  map) is the same filling zoom. Editing the bounds still frees the map. Agrees with `12` §3 Maps and `13` §2 (only
  the area inside the bounds is shown).
- Why: owner request (2026-11-26).

## D-088 (2026-11-26) — Map buttons, filters, and search as white pills

- Type: implementation (owner request with a second design image: keep the map as it is, restyle its controls)
- Decision: on the visitor map and every map's controls:
  - search field: a white pill with a soft shadow and the search icon inside;
  - type filters: separate white pills with a soft shadow, the chosen one near-black (`#111827`) with white text; the
    counts leave the pills (the "n of m places shown" line keeps the total); the Category choice is the same pill;
  - map buttons: separate round white buttons with a soft shadow (zoom in, zoom out, full screen), and recentre as
    the one filled purple button, with a navigation arrow;
  - popup actions and the Map editor's "Edit bounds" are pills too; "Done" is near-black while bounds are edited.
  Pins, labels, routes, the list, and the layout of D-086 and D-087 are unchanged.
- Why: owner request (2026-11-26).

## D-089 (2026-11-26) — The visitor map's search sits on the map

- Type: implementation (owner request, after the design image of D-088)
- Decision: the search pill moves from the "Find a place" list onto the map, top left, before the filter pills, and
  reads "Search <map name>". It narrows the pins, routes, and list together with the filter, and the "n of m places
  shown" count follows both. It shows on every map with the visitor layout, even an empty one, and hides while bounds
  are edited. Where the map is narrow it takes its own row above the pills.
- Why: owner request (2026-11-26).

## D-090 (2026-11-26) — The map's search also finds locations in the area

- Type: implementation (owner report that the search "is not working" on a map with nothing placed; the owner chose
  to have it find map locations too)
- Decision: typing still narrows what is placed (D-089). Enter also looks the words up on OpenStreetMap Nominatim
  (the geocoder "New map" already uses, `09` §22), limited to the map's bounds (`viewbox`, `bounded=1`), or to the
  area on screen when the map has none. The results open under the search pill ("Press Enter to find …", then the
  locations, "No location called … in this area", or a not-reachable note); picking one centres the map on it at
  zoom 15 or closer, with a dark pin and its name, and clears the search. The bounds still hold. The lookup runs only
  on Enter and at most once a second, as Nominatim's usage policy asks (no search-as-you-type). Names come in the
  local language, as Nominatim returns them. Clicking the search, filters, results or popup does not count as the
  author moving the map, so the initial view does not change.
- Why: owner request (2026-11-26).

## D-091 (2026-11-27) — "Find a place" lists the locations found

- Type: implementation (owner report that "Find a place does nothing" on a map with nothing placed)
- Decision: the "Find a place" panel beside (or under) the visitor map now holds the location lookup of D-090. While
  the search has text, it lists the placed items that match and, under "Locations in this area", the Nominatim
  results (or "Press Enter in the search to look up …", loading, not-reachable, no-result notes); picking a row moves
  the map there as before. The note under the search pill only says how many were found and points to the panel. The
  location picked stays at the top of the panel ("Location shown on the map"), re-centres the map when clicked, and
  has a remove button. With nothing placed and no search, the panel says so and offers "Search this area", which
  puts the cursor in the map's search. Supersedes the result list under the search pill in D-090.
- Why: owner request (2026-11-27); the panel is named "Find a place" and was the only empty, inert part of the map.

## D-092 (2026-11-27) — Zoomed out, a limited map shows its whole area

- Type: implementation (owner report: "I have to be able to see the whole island when I am not zoomed")
- Decision: supersedes the minimum zoom of D-087. A map limited to its bounds can be zoomed out until the whole area
  fits the canvas (`getBoundsZoom(bounds, false)`), no further; panning still stops at the bounds. Where the canvas
  and the area differ in shape, the strip beyond the area shows the real map under a light white veil instead of a
  flat fill. The zoom offered for a new or re-cropped map's initial view is that same whole-area zoom (New map,
  Edit bounds in the Map editor, Edit map area in the Place editor). The Place editor's linked map opens fitted to
  the area; the Map editor still opens at the map's saved initial view, which the author sets by panning and zooming.
- Why: owner request (2026-11-27); on a tall or narrow area such as an island, filling the frame cropped most of it.

## D-093 (2026-11-27) — A dialog's buttons are always in view

- Type: implementation (owner request: "when I open a dialog, I should be able to see the whole content, and not
  scroll to press save")
- Decision: every modal dialog (`AppDialog`) takes the window's height less a 1–1.5rem margin instead of 82% of it,
  and keeps its title and its action buttons fixed; when the window is still too short, only the content between
  them scrolls, so Save, Create or Cancel never needs scrolling to. The New map dialog's map is
  `clamp(12rem, 100dvh − 27rem, 21.25rem)` tall, so the whole dialog fits a laptop window without scrolling. The
  Preview in app pop-up card (D-059) is unchanged.
- Why: owner request (2026-11-27).

## D-094 (2026-12-01) — The Dashboard takes the owner's card design

- Type: implementation (owner request with a design image; replaces the layout, not the content, of D-070)
- Decision:
  - status banner: an icon tile (tick, or alert when blocked), the heading and one sentence. Not blocked, the heading
    is "Your visitor app is live" when the application status is `LIVE`, else "Ready for visitors"; the sentence
    counts the warnings in bold. An amber "Review N warnings" pill opens the full readiness list under the banner
    (blocking items first, then warnings). Blocked, the first three blocking items show as before with "Fix first
    issue". The heading carries "(ready)" or "(blocking)" for screen readers, so the state does not rest on colour;
  - "Suggested next steps", "n of m done", beside the Languages and Project details cards (stacked under 1024 px).
    The steps are stable and ticked when done: "Finish the <language> texts" per language, default first, with
    its bar and Continue (Translations); "Add your first route", naming which of Routes, Guides, Events are empty;
    "Review the N warnings", whose Review opens and focuses the banner's list. A Project without content keeps the
    getting-started guide of D-070 in this place;
  - Languages: one bar per language, "Open translations" top right. Project details: label and value rows, the
    summary above them, "Content revision" as the last row;
  - "Your content": one tile per kind with its icon, count, label and "View all"; kinds with content first. An
    empty kind is a grey "Not started" tile with "+ Add the first one", leading to its list. Tile icons are the
    Dashboard's own; the menu stays text only (D-085);
  - pending changes and the loading, error and Try again behaviour of D-070 are unchanged.
- Why: owner request (2026-12-01).

## D-095 (2026-12-01) — A Route's stops in the preview: map, then the stops one after the other

- Type: implementation (owner request, with the route screen of the earlier iGuide app,
  `iguide-3fb8e.web.app/routes/results/138`, as the model)
- Decision: in Preview in app and in the Route editor's preview, the "Stops" list of a Route becomes a route block
  (`components/preview/RouteStops.vue`):
  - a map of the stops as numbered pins joined in order (back to the first for a loop), framed on the stops, on the
    preview's base map (D-086); an indoor Route has no map;
  - a "Stop n of N" bar, kept in view while scrolling, with the current stop's name and Previous / Next;
  - every stop as a card, in order and joined by a dotted thread: the point of interest's hero image (else its first
    gallery image), the stop's title, the Route's own note for the stop, and the point of interest's summary (else
    its description), cut to four lines with Read more; "View details" opens the point of interest's page (D-082),
    "Directions" links to OpenStreetMap directions (Q-010);
  - a pin, a card, a stop number, or Previous / Next makes that stop current: its pin is enlarged, its number filled,
    its card outlined and scrolled into view;
  - the visitor-facing words are in Greek or English with the previewed language (`strings.ts`).
  Not taken from the earlier app: the recorded track (Routes keep no geometry, backend `03` §9), days of a multi-day
  route, geofenced arrival, favourites, and sharing.
- Why: owner request (2026-12-01).

## D-096 (2026-12-01) — A Route's distance is typed in kilometres

- Type: implementation (owner request)
- Decision: the Route editor's distance field reads "Distance (km)" and takes kilometres with a dot or a comma and up
  to three decimals (2.4, 2,4, 21.1). It saves whole metres (`distanceMeters`, unchanged in the API), rounded, and
  shows the saved metres back as kilometres without trailing zeros. Values from 0.001 to 1000 km.
- Why: owner request (2026-12-01).

## D-097 (2026-12-01) — The Dashboard's warnings open in a dialog

- Type: implementation (owner request; changes how D-094's list opens)
- Decision: "Review N warnings" on the status banner, and Review in the Suggested next steps, open the readiness list
  in a dialog (`AppDialog`: focus inside, Escape and Close return focus) instead of unfolding it under the banner.
  Titled "Warnings (N)", or "Readiness issues (N)" while something blocks, when the blocking items come first under
  their own heading, all of them. Each row: the kind chip, where, what is wrong, and Fix, which opens the Resource
  and closes the dialog.
- Why: owner request (2026-12-01).

## D-098 (2026-12-01) — Lists reorder by the drag handle alone; no "+ Sub" on Categories

- Type: implementation (owner request: "remove sub button and the arrows, drag and drop is enough")
- Decision:
  - the content lists (Places, Points of Interest, Routes, Guides, Events, Categories, Floor plans) lose their ▲ ▼
    buttons. The ⠿ handle stays the only control: dragged with the pointer, and focusable (Tab), moving its row with
    the Up and Down arrow keys. That keeps the keyboard alternative of AGENTS.md section 4 rule 7 and `14` §4
    without visible buttons; each move is still announced, and focus returns to the handle after the save. The
    handle is a `span role="button"`, because Firefox starts no drag from a button. The Route editor's stops and the
    Navigation editor keep their own controls;
  - the Categories list loses "+ Sub"; a subcategory is made from "New category" by choosing Subcategory and its
    parent, as before.
- Why: owner request (2026-12-01).

## D-099 (2026-12-01) — Lists leave archived items out by default, show no slugs, and keep a fixed search width

- Type: implementation (owner request: archived items out of the default view, no slug under titles "everywhere",
  a search bar that keeps its size when filters are added)
- Decision:
  - status filter: a new default, "All but archived" (`CURRENT`), on Places, Points of Interest, Routes, Guides,
    Events, Categories, and Media; "All, with archived" shows them again, and DRAFT, ACTIVE, ARCHIVED, Pending
    changes remain. The default counts as no filter (no chip). Maps and Floor plans, which have no filters, hide
    archived rows behind "Show archived (n)" under the list. Reordering stays available in the default view: archived
    rows keep their place in the saved order, moves step over them, and positions are counted among the rows shown
    (`useReorder` `shown`). Categories keep the tree in the default view; the subcategories of an archived parent show
    at the top level;
  - slugs leave the line under each title in every list (Category codes too, which read as slugs), and the editor
    headers of Places, Points of Interest, Routes, Guides, and Events. A point of interest's exhibit code stays, since
    visitors type it. The slug is still searched;
  - the lists' search field is 18 rem wide (full width on a phone) and no longer grows or shrinks with the filter
    chips beside it;
  - the reorder hints read "drag to reorder" (D-098).
- Why: owner request (2026-12-01).

## D-100 (2026-12-01) — Leaner editor head and Status panel; "What needs attention" in a dialog

- Type: implementation (owner request: less information on each page)
- Decision, in `EditorShell` and so in every Resource editor:
  - the head's subtitle no longer ends in "· version N"; the version stays in Status and visibility;
  - Status and visibility loses its Status row (the head's chip shows it), its Slug row, and the sentence "Active:
    visible to visitors while the application is live."; the draft hint, the pending-changes sentence and the
    archived sentence stay, since they say what to do;
  - What needs attention shows the count ("3 items, 1 blocking") and a "Review …" button, amber for warnings only,
    crimson when something blocks, which opens the items in a dialog as on the Dashboard (D-097): blocking first,
    each with Fix, which closes the dialog and focuses the field. "Nothing: visitors see a complete …" stays as is.
- Why: owner request (2026-12-01).

## D-101 (2026-12-02) — The preview's route screen after the owner's design: overview, then the walk

- Type: implementation (owner request with a design image of the route screen; supersedes the layout of D-095)
- Decision, in Preview in app and the Route editor's preview:
  - overview, in this order: the hero image edge to edge on a phone, the page as a sheet with rounded top over its
    foot; the title; chips with icons in the previewed language (Outdoor / Υπαίθρια, distance as "10,7 χλμ",
    "6 στάσεις", then duration, difficulty, mode, loop when set); the summary; a map card of the stops (numbered pins
    joined in order) with "Open map" / "Άνοιγμα χάρτη" to enlarge it; "Stops", one row per stop with a thumbnail
    (the point of interest's image, else a tint) carrying the stop number, the title, and the Route's note for the
    stop or "Starting point" / "Finish" on the first and last; then the description and "Before you start"; media.
    "Start the route" / "Ξεκινήστε τη διαδρομή" stays pinned to the bottom of the screen;
  - the walk, from Start, a stop row, or a pin: one stop at a time replacing the page, with Close, "Stop n of N" and
    a progress bar, the map with the stop's pin enlarged, the stop's image, title, note and full text, "View details"
    and "Directions", and Previous / Next (Finish on the last stop, back to the overview) pinned to the bottom. This
    is the "one after the other" of D-095; the long card list of D-095 is gone;
  - the route chips' words come from `strings.ts` (Greek or English), no longer from the editor's English labels.
- Why: owner request (2026-12-02).

## D-102 (2026-12-02) — A point of interest can be made on the floor plan itself

- Type: implementation (owner request: creating points inside a building took a detour through the Points of
  Interest list; the Karatheodori museum tour, numbered stories on a floor image, as the model)
- Decision: the floor plan editor's toolbar has "+ Add point". It turns the cursor into a crosshair (Esc or Cancel
  leaves); a click on the plan opens "New point on the plan", asking the title in the default language and an
  optional exhibit code. "Create and place" creates the point of interest as a draft in the plan's linked Place
  (none when the plan has no Place) and places it at the spot clicked; a dashed marker shows the spot while the
  dialog is open. From the keyboard the button opens the dialog at once and the point lands in the middle of the
  plan, to be moved with the arrow keys as before. The plan itself still saves with Save, as for any placement. The
  Placed list gains "Edit", which opens a point's editor for its texts and media.
- Not yet: the floor plan in the visitor preview (the Place page and indoor Routes), proposed to the owner as the next
  step.
- Why: owner request (2026-12-02).

## D-103 (2026-12-02) — Place setup says how to get a floor plan instead of a map

- Type: implementation (owner report: "there is no option of the floor map" on an outdoor Place)
- Decision: under Place setup's link step, an outdoor Place reads "Need a floor plan instead? Set the Type to
  Building, Floor or Room and save" (", after unlinking this map" while one is linked), and an indoor Place the
  converse; "Type" moves focus to the Type field. The rule itself is unchanged: the type decides the setting
  (D-057), an outdoor Place links a geographic map, an indoor one a floor plan (`03` §5).
- Why: owner report (2026-12-02).

## D-104 (2026-12-02) — An indoor point of interest is placed on its Place's floor plans

- Type: spec-interpretation (owner request; QUESTIONS.md Q-011 proposes the text for `12` §3)
- Decision: in the Point of Interest editor's Placement card, when the point's Place, or a Place it sits in, is
  indoor, the latitude and longitude fields and the geographic map give way to "Position in <Place>":
  - the floor plans of the nearest indoor Place up the chain that has any, as floor buttons in `sortOrder` (a dot
    marks the floors the point is on); the chosen plan with the point as a filled pin and the others as hollow dots;
  - a click puts the point there and saves at once on the floor plan (`setPlanSpot`): a DRAFT plan through its
    position rows, an ACTIVE plan in its working copy, so visitors see it once the plan's pending changes are
    applied, which the note says; "Remove from this floor" takes it off; "Open floor plan" opens the plan editor;
  - from the keyboard, "Place in the middle", then the arrow keys move the focused pin (Shift for five percent),
    saved 0.7 s after the last key;
  - without any floor plan, it says the Place has none and to link or create one in the Place's setup.
  The position is not part of the point's own Save: it belongs to the floor plan (`03` §8). A point that has saved
  coordinates keeps them; they are not shown while it is indoors. Outdoor points keep the map. Mixed Projects work
  per Place, by its setting.
- Why: owner request (2026-12-02).

## D-105 (2026-12-02) — Place setup chooses between a geographic map and a floor plan

- Type: spec-interpretation (owner report: "here I should be able to choose the floor plan"; `12` §3 has Place setup
  show the `INDOOR` / `OUTDOOR` choice, which D-057 had folded into the type)
- Decision: Place setup's step 2 is "Map or floor plan", two cards: "Geographic map · Outdoor" and "Floor plan ·
  Indoor". Choosing the other card gives the Place a type of that setting, Building indoors and Site outdoors unless
  its type already fits, and saves the Place, so the floor plan (or map) list under it is offered at once. While a
  map or floor plan is linked the other card is disabled, with the note to set the link to none first. The type field
  stays and still decides the setting (D-057). This replaces the hint of D-103.
- Why: owner report (2026-12-02).

## D-106 (2026-12-02) — The CMS offers only the spatial kind the Project works with

- Type: spec-interpretation (owner request: "if I choose the outdoor trail I work only with maps, the museum only with
  floor plans, the multi-region network with both; do not show me what has nothing to do with it"; QUESTIONS.md
  Q-011, GAPS.md G-038)
- Decision: `useSpatialModes` reads the Project's capabilities (`MAPS`, `FLOOR_PLANS`, by Template and App settings
  → Features; both while unknown or both off) and every screen shows only what applies:
  - the menu names the section "Maps & Floor Plans", "Floor plans", or "Maps"; the tab strip shows only the kinds
    offered (none for one kind), and the other kind's page redirects to the offered one;
  - Dashboard: no Maps or Floor plans tile for the kind not offered;
  - Place: a new top-level Place starts indoor (Building) when only floor plans are offered; Place setup shows only
    the offered card ("2 · Floor plan" alone for a museum); the type list offers only the offered setting's types
    (the current type always stays listed);
  - Point of Interest: maps only never shows floor plans; floor plans only never shows the geographic map or the
    coordinates, and a point outside any indoor Place reads "choose the building, floor or room … then place it on
    its floor plan here";
  - Route: the create dialog and the editor offer only the offered setting, chosen already when it is the only one
    (an existing Route keeps its own);
  - "How visitors reach it": a trigger type the Template does not offer is not shown (a museum Template has no
    location triggers); one turned off in Features stays greyed with the reason, since it can be turned on.
  A Project offering both (multi-region network) works per Place, by its setting.
- Why: owner request (2026-12-02).

## D-107 (2026-12-02) — One spatial kind: Place setup shows no choice

- Type: implementation (owner report: in a floor plan Project the "Map or floor plan" cards are useless)
- Decision: when the Project offers one spatial kind (D-106) and the Place already has it, Place setup shows no cards
  for step 2, only "2 · Floor plan" (or "2 · Map") with its list. A Place whose saved setting is the other kind still
  sees both cards, so it can be switched. Level (top-level or sub-place) stays.
- Why: owner report (2026-12-02).

## D-108 (2026-12-02) — The kind of Project, not Features, decides maps or floor plans

- Type: spec-interpretation (owner: "that won't be the user's responsibility; the app displays the relevant
  information based on the type of project selected"; amends D-106; GAPS.md G-038, QUESTIONS.md Q-011)
- Decision: `spatialModes` takes the Project's Template key: `museum…` works with floor plans only, `outdoor…` with
  geographic maps only, any other (`multi-region-network`) with what its Template declares, both today. A capability
  the Template does not declare is never offered. App settings → Features, which governs what visitors get, no
  longer changes the authoring tools. Everything D-106 and D-107 hide follows: in a museum Project, Place setup shows
  only "2 · Floor plan", no Maps tab or tile, indoor types and Routes only, no geographic map on points of interest.
- Why: owner instruction (2026-12-02).

## D-109 (2026-12-02) — An indoor Route has no setting choice, mode, difficulty, or distance

- Type: implementation (owner report: Setting, Mode and Difficulty are useless for a floor plan Route)
- Decision: in the Route editor, Setting shows only when the Project offers both settings (D-108), or the Route's own
  differs; Mode, Difficulty and Distance (km) show only for an outdoor Route. An indoor Route saves with no travel
  mode, difficulty or distance, and the hidden distance is not validated. The visitor chips of an indoor Route show
  no distance, difficulty or mode (D-101). Duration, Category and "ends where it started" stay.
- Why: owner report (2026-12-02).

## D-110 (2026-12-02) — The welcome page after the owner's design

- Type: implementation (owner request with a design image and notes; `12` §3 Project picker)
- Decision:
  - head: "Welcome, <name>", "Pick a project to keep working on, or start a new one.", a search ("Search N
    projects", on name, slug, organisation and Template) and "+ New project";
  - "Continue where you left off": the most recently updated Project that is set up (else the most recent), with its
    cover, name, organisation · Template · Updated date, and "Open project" (or "Resume setup"); hidden while
    searching or filtering;
  - tabs with counts: All, Live, Ready, In setup, each shown only with Projects in it; "Sorted by last updated";
  - per organisation, its name and "n projects", then equal-height cards sorted by last update: a 16:9 cover with a
    status pill (green dot Live, grey dot Ready, amber dot In setup), the name on one line, the slug, then
    "Template · Updated date" in two lines, or "Setup not finished" and "Resume setup";
  - covers: Projects have no cover of their own, so a card shows the first image of the Project's media library
    (`GET .../assets?type=IMAGE`), read when the card comes into view; a Project in setup or without images shows a
    soft tinted "Add a cover photo" box (the stripes of the first version were hard on the eyes);
  - the header has no Project switcher on this page, which is the picker.
  "Live" is not the design's word for every initialized Project: it is kept for a Project whose visitor app is live
  (`applicationStatus` `LIVE`, as the Dashboard says, D-094); an initialized Project whose app is not live is
  "Ready". On 2026-12-02 no Project is live, so the Live tab does not show.
  Proportions (owner, same day): every cover, the "Continue" one included, is a 16:9 frame with the photo cropped to
  fill it (the photo is laid absolutely in the frame, so a tall photo cannot stretch it), and every card has the same
  fixed height whatever it holds; titles take up to two lines and every card keeps room for two.
- Not done: a cover chosen by the author (no field in the backend; would be a spec and backend change).
- Why: owner request (2026-12-02).

## D-111 (2026-12-02) — One order for the editors' cards

- Type: implementation (owner request: "first the title with the general information, then Place setup or Placement,
  then Media, then How visitors reach it, and finally Details"; only the order changes)
- Decision: the cards of the Resource editors follow that order:
  - Place: texts, Place setup, Media, How visitors reach it, Details;
  - Point of Interest: texts, Placement, Media, How visitors reach it, Details;
  - Route: texts, Route metadata, Stops, Media, How visitors reach it, Details;
  - Event: texts, Occurrences (general information), Where and booking, Media, How visitors reach it, Details.
  Guides and Categories already followed it (they have no media or triggers); the map and floor plan editors are
  not forms of this kind. Nothing in the cards changed.
- Why: owner request (2026-12-02).

## D-112 (2026-12-02) — "Preview in app" beside the main action; the screen fits the pop-up

- Type: implementation (owner request; amends the placement of D-056 and the size of D-059)
- Decision:
  - "Preview in app" moves from the side column into the editor head, an outline button just before "Apply changes"
    or "Save"; the pop-up still opens below it, right edges aligned, and Escape or Close return focus to it;
  - the previewed screen is smaller and bounded: a phone at most 330px wide in a phone's proportions (9:18), Web
    and Kiosk at most 36rem tall, all no taller than the window less 11rem; base sizes 13.5px (Mobile), 14px (Web),
    16px (Kiosk). The screen scrolls inside the frame with the app header and bottom bar fixed, so the whole first
    screen shows without scrolling the pop-up; a newly opened screen starts at its top.
- Why: owner request (2026-12-02).

## D-113 (2026-12-02) — Spatial Areas: one section, four kinds, every Project

- Type: spec-interpretation (owner decision; QUESTIONS.md Q-012; supersedes D-106, D-107, D-108 and the setup cards of
  D-105)
- Decision:
  - "Places" becomes **Spatial Areas** ("Buildings, floors, rooms and outdoor places, with their floor plans and
    maps"); "Maps & Floor Plans" leaves the menu and the Dashboard tiles. Their lists stay reachable, for maps and
    floor plans attached to no area, from a note on the Spatial Areas list; an attached one opened from any link
    forwards to its area's page;
  - an area is one of four kinds, chosen in its "Area setup" (step 1 "What is it?"): Building, Floor, Room (indoor,
    floor plan) or Place (outdoor, map). A kind sets the type and the setting (`placeTree.ts` `kindOf`,
    `typeForKind`: Place is saved as `AREA`; Region, Destination, Site, Area and Other read as Place). The Details
    card has no Type select any more; the kind of the other setting is refused while a map or floor plan is
    attached ("first remove its floor plan");
  - step 2 "Level": top-level or inside another area, the choices following the kind: a Floor in a Building, a Room
    in a Floor or Building, a Building or Place in a Place. Floors are areas inside a building, each with its plan;
  - the template rule of D-106 to D-108 is dropped: every Project offers all four kinds, Routes Indoor and Outdoor,
    and points of interest a map or a floor plan by their area (D-104 stays);
  - wording: "New area", "Area created", "Inside another area".
- Why: owner decision (2026-12-02).

## D-114 (2026-12-02) — An area's floor plan or map is edited on its page

- Type: implementation (owner decision)
- Decision: Area setup's step 3 is the area's floor plan (indoor kinds) or map (Place):
  - floor plan: "Upload the floor plan" (asset picker with upload) creates the plan, named after the area and
    attached to it; then `components/spatial/AreaFloorPlanEditor.vue` (from the floor plan editor) shows the image
    with its points, "+ Add point" (new points of interest are created in this area), Replace image, the points on
    the plan with their coordinates, and what can still be placed, this area's points and sub-areas first and the
    rest folded. Plans attached before (more than one) are named under it;
  - map: "Find the area on the map" opens the map search of "New map", prefilled and attached to the area; then
    `components/spatial/AreaMapEditor.vue` (from the map editor) shows the visitor map with Edit bounds and
    draggable pins, what is on the map and what can be placed, and "Map settings" (visibility, visitor filter,
    initial view, bounds) folded under it. The page's own map-area crop (D-092 era) is replaced by it;
  - "Remove floor plan" / "Remove map" detach it (confirmed); it stays in the Project, listed as not attached.
- Why: owner decision (2026-12-02).

## D-115 (2026-12-02) — One Save for an area and its floor plan or map

- Type: implementation (owner decision)
- Decision: the floor plan or map editor runs as the page's companion (`useResourceEditor` `companion`, its draft
  stored under its own key, no leave guard of its own; the area's guard covers both through `alsoDirty`).
  `EditorShell` takes it as `companion`: "Unsaved changes" covers both; Save saves the area, then the plan or map;
  Apply changes asks once, then applies the area's pending changes and the plan's or map's (or saves a DRAFT one);
  Activate activates the area, then a DRAFT plan or map (a plan without image reports why). The conflict dialogs moved
  to `EditorDialogs.vue` and show for both editors.
- Not done: deactivating or archiving an area with an attached plan or map is refused by the backend (GAPS.md G-039).
- Why: owner decision (2026-12-02).

## D-116 (2026-12-02) — Create a Project: styles by the kind of place they suit

- Type: implementation (owner request, with the "Template Range" design board, which describes each of the nine style
  presets by the place it serves)
- Decision: step 2's Style shows the Template's presets grouped by kind of place: Museums and collections (Gallery
  House, Plate & Negative, Foundry Works), Outdoor sites and trails (Quarry Trail, Caldera Geopark, Street Notes,
  Little Digs), Several sites in one app (Aegean Network), Festivals and events (Six Nights). The group that fits the
  chosen Template comes first with "Fits <Template>" (museum… → museums, outdoor… → outdoor, multi-region… →
  several sites). Each card shows the preset's colours and heading font, its name, "Selected" or "Suggested", one
  line on what it is best for, and its fonts, corners and spacing; under the cards, why it suits that place. The
  wording lives in `workspace/styleGuide.ts`; a preset it does not know is listed under "Other styles" with its own
  description.
- Why: owner request (2026-12-02).

## D-117 (2026-12-02) — The chosen style stays in view, with what it is

- Type: implementation (owner request: more information on the chosen style's card, and seeing a choice at once
  instead of scrolling back up)
- Decision: in Create a Project step 2, the chosen style is a card beside the list, pinned while the list scrolls
  (from 768 px; on a phone it follows the list): "Your style", its name and group, what it is best for and why, the
  Home Page in it (header with the Project name, a heading and line of text in its fonts, two cards, the accent
  button), then its heading and text fonts shown in themselves, its four colours named (Main, Accent, Background,
  Text), its corners and spacing, and the surfaces chosen. It is a polite live region, so a new choice is announced.
  The line under the list that repeated the choice is gone.
- Why: owner request (2026-12-02).

## D-118 (2026-12-03) — Animated sign-in screen

- Type: implementation (owner request: the "Visitor Map Redesign" design board, "Sign in · H, trail and statue")
- Decision: the sign-in screen is a full page with its own brand bar (the iGuide CMS logo; the CMS header is hidden
  while signed out), a headline, one line on what iGuide publishes, and one gradient "Sign in"
  button "with your UNICHE account" that opens UNICHE sign-in as before. Beside it an animated phone plays a 23-second
  loop (an outdoor route drawing its stops, a statue in a gallery scanned to show its hotspot, a walk across a floor
  plan) under a floating pin, with a kiosk and a signpost. The texts are in English only (the owner removed the design's EN / ΕΛ
  switch, 2026-12-03). The drawing is decorative (aria-hidden), left out below 768 px, and stands still for
  reduced motion. The logo and statue images come from the design (`src/assets/sign-in/`).
- Fit (2026-12-03, owner's laptop screenshot and mobile sketch): the page fills exactly the window height; the
  drawing is a 600 × 600 stage scaled to its column, and headline, text and button scale with the window height, so
  nothing is cut off on short laptop screens or at browser zoom. On a phone (under 768 px) the phone and pin come first
  (no signpost or kiosk), then the title and text, and the full-width button sits at the bottom of the screen with
  the account line centred under it. Checked at 1920×1000, 1536×730, 1366×768, 1280×600, 820×1180, 390×844 and 360×640:
  no horizontal or vertical overflow. The header and content are capped at 80rem and centred, so on large screens the
  space between the button and the drawing keeps the proportions of the owner's 770 px reference instead of growing
  with the screen; headline and lead also scale with the window width. Also checked at 2560×1300, 1904×940, 770×490.
- Why: owner request (2026-12-03).

## D-119 (2026-12-03) — Welcome page without "Continue where you left off"; a cover placeholder that stands out

- Type: implementation (owner request)
- Decision: the welcome page drops the "Continue where you left off" card (part of D-110); it opens on the search,
  the tabs and the Project cards. A Project without a cover photo shows a mid-lavender gradient (#e2d9f3 to #cfc2ea)
  with dark purple "Add a cover photo", clearly darker than the grey page (#f3f4f6) and the white card, instead of the
  near-white gradient that blended into both.
- Why: owner request (2026-12-03).

## D-120 (2026-12-03) — No "Internal name" field in the editors

- Type: implementation (owner request)
- Decision: the Place (area), POI, Route, Guide and Event editors no longer show "Internal name" in Details. The
  field is optional in the backend; an existing value is still loaded and sent back unchanged on save, so nothing is
  lost. A floor plan created from an area still takes the area's title as its internal name.
- Why: owner request (2026-12-03): less to fill in.

## D-121 (2026-12-03) — Previews fit the window on every screen

- Type: implementation (owner request: "Preview in app" ran past the bottom of a laptop window; fit every screen)
- Decision: the "Preview in app" pop-up is exactly as tall as the room it has below its button (lifted towards the
  window's top when less than 600px are left there), and lays out as a column: its header and a one-line note keep
  their size and the device fills the rest. A phone keeps its 9:18 proportions at most 660px tall; Web and Kiosk fill
  the width, at most 36rem tall; the screen's content scrolls inside the device. The note under the screen is one
  line (what it shows and the language) with "About this preview" opening the rest. The scaled devices of Visitor app →
  Preview and Navigation are no taller than the window less about 10rem and are centred when that makes them narrower.
  Supersedes the `100dvh − 11rem` cap of D-112.
- Why: owner request (2026-12-03).
- Checked on a stand-alone page mounting the real pop-up and preview at 1912×841, 1536×730, 1366×768, 1280×600,
  820×1180 and 390×844, Mobile, Web and Kiosk: the pop-up, device and note end inside the window every time. The
  Visitor app → Preview and Navigation frames are not yet seen signed in.

## D-122 (2026-12-03) — One CMS size from tablets up: 13.5 px at 100 % zoom

- Type: implementation (owner request: "I want the screen to look like this everywhere when the zoom is set to 100%
  (except on mobile)", with a screenshot of the Place editor at 90 % zoom on a 1905 px window)
- Decision: the root font size, which every rem in the CMS follows (D-079), is 84.375 % (13.5 px with the browser's
  default) from 768 px wide up, and stays 100 % on phones. It replaces D-079's steps by width (87.5 % from 1024 px,
  93.75 % from 1536 px, 100 % from 1920 px), so a laptop and a large monitor show the CMS at the same size, the size of
  the owner's reference. Still a percentage, so a raised browser default font size enlarges it. Pixel-sized parts
  (device previews, the sign-in drawing, map markers) are unchanged.
- Why: owner request (2026-12-03).

## D-123 (2026-12-03) — "Preview in app" shows the whole screen of each device

- Type: implementation (owner request: Web and Kiosk looked cut off; better a little cropped than cut off; a larger
  pop-up on a large screen; no scrolling to see what the app looks like)
- Decision: every surface in the pop-up is the whole screen of a device, laid out at a compact screen size (phone
  360 × 720, browser 1024 × 700, portrait kiosk 600 × 1066) and scaled down, never up, to fit the room in the pop-up,
  width and height. Where the room is short, the screen may be up to 15 % shorter than its proportions instead of
  smaller still: header and bottom bar stay whole, only content under the first screen is left out (it still scrolls
  inside). The pop-up has one size whatever the surface (owner, 2026-12-03: it must not change size): 960 px wide,
  narrower on a smaller window, and the window's whole height, over its button; only the device inside changes size,
  so a web page is drawn smaller than it is to fit whole. Refines D-121 for the card.
- Why: owner request (2026-12-03).
- Checked on the stand-alone page (real pop-up and preview) at 1912×841, 1536×730, 1366×768, 1280×600, 820×1180 and
  390×844 for Mobile, Web and Kiosk: the pop-up has the same place and size for all three, and the whole device and the
  note are inside the window every time; on 1912×841 Web is drawn 931 × 637 px.

## D-124 (2026-12-04) — Create a Project redesign: kind of place, then look

- Type: implementation (owner request with a mock of the style step, "How should the app look?"; owner choice on
  capabilities, 2026-12-04). Spec fit unchanged: three steps, Template and style in step 2, step 3 locked until step 2
  is confirmed, resume at step 2 (`12` §4); D-071 and D-074 behaviour kept.
- Decision:
  - the flow is one sheet on the canvas: "Create a Project · Step n of 3" (the page's h1), three bar segments in a
    `Steps` navigation (each opens a step already reached, `aria-current="step"`, done or not available yet for screen
    readers), a round Close, a question as each step's heading (it takes focus), and a pinned foot with Back, what is
    chosen so far, and the step's one primary action;
  - step 1 is "Name your Project" (name first, then organisation and summary); step 3 keeps "Languages and surfaces";
  - step 2 asks "What kind of place is it?" first: one card per Template with its surfaces, the capabilities that set
    it apart from the other Templates (a tick and a line on what each does), "Not included: …" for those it lacks,
    what every Template shares in one line, and the Categories it starts with. All of it comes from `GET /templates`
    (`capabilities`, `supportedSurfaces`, `initialCategories`), with the App settings names (`CAPABILITY_NAMES`);
  - then "How should the app look?" after the owner's mock: filter chips (All, Museums, Outdoor, Several sites,
    Festivals; `STYLE_GROUPS.short`) over a grid of style cards, the groups that fit the Template first (D-116). Each
    card is the Home Page in that style (Project name, welcome, two cards, the main button in its fonts, colours,
    corners and spacing), then its name in its heading font, "Suggested" for the Template's default, what it is best
    for, its four colours and its corners. The chosen card has a ring and a check; the why, fonts and spacing are its
    screen-reader description. This replaces D-116's grouped list and D-117's pinned "Your style" panel;
  - "Make default" in step 3 is named by its visible text plus the language ("Make default: English").
- Not adopted: the owner's "Template Range" board gives each of the nine styles capabilities of its own (navigation
  shape, triggers, entities). The backend has three Templates and treats styles as looks any Template can use, so the
  CMS shows capabilities per Template only (G-041).
- Why: owner request (2026-12-04): authors should understand what they get before choosing.
- Checked: `vue-tsc -b`; the stubbed app (temporary harness: signed-in session, `/templates` built from the backend's
  template and preset files) under Vite+ and Chromium at 1440×900 and 390×844: each step, focus on each heading, the
  Outdoor chip narrowing nine styles to four, Template and style cards as toggles, no sideways scrolling; axe (WCAG 2.0
  and 2.1 A, AA) clean on all three steps.

## D-125 (2026-12-04, revised 2026-12-07) — "See all projects" in the Project switcher; no new logo

- Type: implementation (owner requests)
- Decision: the Project switcher's menu ends with "See all projects" (the projects page, from any Project) above
  "+ Create Project". The header, the sign-in screen and the favicon stay as they were: a route-shaped iGuide mark was
  drawn on 2026-12-04 and withdrawn by the owner on 2026-12-07, and its files were removed.
- Why: owner requests (2026-12-04, 2026-12-07).

## D-126 (2026-12-08) — App settings → Appearance and Features

- Type: implementation, with spec interpretations (owner request: "implement the App settings")
- Spec: `12` §3 App settings, §4 Change surfaces (unchanged), §7 endpoint table; `04` §9–11; `03` §2
  `featureConfiguration`; `14` §2 contrast thresholds [ARC_4.3]. Backend D-040 (`GET`/`PUT .../theme`,
  `GET`/`PUT .../settings`, `GET /templates/{id}`).
- Decision:
  - Appearance (`views/workspace/AppearanceView.vue`, route `app-settings`): the style in one line (preset name, or
    Custom once any value differs from it; font pair, corners, spacing, four swatches) with "Change" opening the
    Template's presets, closing on choice; "Fine-tune this style", closed by default, with Typography (named pairs),
    Colours (picker and `#RRGGBB` field each), and Shape and spacing; Brand (wordmark, empty = Project name; logo from
    the Project's images); Chrome (the Template's `shellSchema` options, each row greyed with the reason while its
    surface or capability is off, still editable since the value is kept, `04` §9); a preview of the stand-in app
    (D-015) in the unsaved theme, on the enabled surfaces. One explicit Save sends the whole theme; `409` offers
    Reload or "Save mine over it" (`12` §5).
  - Features (`views/workspace/FeaturesView.vue`, route `features`): a switch per capability the Template declares,
    the others listed greyed "Not in Template" (`12` §3 rule on disabled capabilities). Switching one off shows, before
    Save, what visitors lose and that Launch lists what still points at it (`03` §2). Save keeps the timezone.
  - After a save the cached theme or settings are dropped and every open user reloads them (`forgetProjectTheme`,
    `forgetProjectSettings`), so the menu's OFF chips and the previews follow at once.
  - The stand-in app now draws the wordmark and, with `feedback: FOOTER`, a Feedback link in the footer.
- Interpretations:
  - "named font pairs" (`04` §9): the ten pairs of the prototype (`workspace/fontPairs.ts`), offered when the Template
    allows both fonts; a stored combination matching none is shown as "Current pair". Templates whose fonts match no
    pair (none of the three seeded today) would offer only the current one.
  - Contrast lines follow `12` §3, not the prototype: text on background (4.5:1), primary and secondary on background
    (3:1). The prototype's "Text on primary" field has no column in `04` §9 and is left out; the ink on the primary
    colour is derived (`inkOn`). Save is disabled while a check fails, since the backend rejects it.
  - Only the main logo (`logoAssetId`) is chosen here, as in the prototype; the compact logo, favicon and splash are
    sent back unchanged.
- Hand-written types (G-001): `platform/theme.ts`, `updateSettings`, `fetchTemplate`, and the Template's
  `themeValues`, `defaultTheme`, `shellSchema`, `defaultShell`.
- Checked: `vue-tsc -b` clean. Not run: the screens signed in against the backend, build, e2e, axe.

## D-127 (2026-12-08) — Pages: the list and the Page builder

- Type: implementation, with spec interpretations (owner request: "implement 'pages'", backend first; backend D-049)
- Spec: `12` §3 Pages and Page builder, Navigation editor; `03` §12–13; `04` §6 `allowedComponentTypes`; `07` §14.
- Decision:
  - `platform/pages.ts` (hand-written, G-001): list, get, create, update (a DRAFT's fields, then its sections:
    delete, update, create, `:order`, errors moved to `components[i]…`), the working-copy payload, status,
    references; `ApplicationTemplate` gains `allowedComponentTypes` and `componentSchemas`; `pages` joins the
    ordered and working-copy kinds; a navigation item input takes `targetPageId`.
  - Pages list (`views/workspace/pages/PagesView.vue`, route `pages`): as the Guides list, with sections and layout
    per row, chips for the menus that open the Page, manual order, lifecycle actions; "New page" asks for the title.
  - Page builder (`PageEditorView.vue`, route `pages/:pageId`) in the editor shell: the title in the Translations
    panel; sections in order, each with its kind, its internal label or first text, Configure/Close, ↑ ↓ ✕ (with
    announcements and focus kept, `14` §4); the form of a section is generated from its schema: one-line and long
    texts in the language chosen in the Translations panel, settings (choices, numbers, switches, media from the
    library, a map, floor plan or Category of the Project) shared by all languages. A required value still missing
    shows in red; it does not block a draft save (backend D-049). "Add section" lists every kind, the Template's
    first; kinds the Template does not offer are greyed with the reason (`12` §3 rule), and kinds whose feature is
    off in App settings stay addable and say visitors will not see them. Layout as a segmented choice; slug.
  - "In menus": one toggle per menu (main menu, footer) that adds or removes a top-level PAGE item at once, a live
    Navigation write apart from the page's Save, with a link to the Navigation editor for labels and order.
  - The Navigation editor shows PAGE items with the Page's title and status and keeps `targetPageId` when moving one.
  - Preview: the stand-in app (D-015) draws the sections in order from the unsaved form: hero, text, image, audio
    and video, lists of active content (featured and Category filters and the limit applied), the map, category
    navigation; sections whose feature is off are left out, as visitors would not get them.
- Interpretations: the prototype's per-surface chips on a section are not built; `03` §12 has no per-surface section
  setting, and surfaces are a Project choice. The note that the language switcher, search and feedback belong to
  App settings is kept from the prototype.
- Checked: `vue-tsc -b` clean. Not run: the screens signed in against the backend (which needs a restart with the
  new slice), build, e2e, axe.

## D-128 (2026-12-09) — Overview redesign: five steps with a status each

- Type: implementation (owner's redesign mockup, 2026-12-09), with an interpretation of the step statuses
- Spec: `12` §3 Overview and §5 readiness; backend D-033 (`GET .../readiness`), D-049.
- Decision:
  - Layout after the mockup, without its language chips (owner, 2026-12-09: removed); "How it fits together" with five step tiles, a
    status chip on each and "N of 5 steps ready" with a bar; Content as a table (type, active, draft, a bar on one
    scale for all kinds) with a "Review drafts" link to the first kind that has drafts; "Next steps" beside it.
    Like every other screen the title is on the left; the cards
    run left-aligned under it at its full width, as on the list screens (owner, 2026-12-09: not centred).
  - One rule for every step (`workspace/overviewSteps.ts`): "To do" while nothing visitors could see exists in it,
    "Needs attention · N" when the readiness report has blocking issues in it, "Ready" otherwise. Readiness issues
    are sorted into steps by kind: content kinds → Content, PAGE → Pages, NAVIGATION → Navigation, PROJECT → App
    settings. "Exists" is: an active content item; an active page; a main-menu item; a language. Warnings never
    change a status and are counted beside it.
  - Pages also counts active pages that no menu item opens (as `12` §3 asks to flag unreachable pages).
  - Preview and Launch is "Ready" when readiness is `activatable` and the four steps before it are ready, and then
    says "launching comes later", since the backend has no go-live action yet (backend G-038).
  - Next steps, at most four, most important first: blocking problems by step; pages no menu reaches; drafts to
    publish by kind; no page; no main menu; kinds still empty (kinds whose feature is off are skipped).
  - The mockup's "Coming next" card is left out: Pages, Navigation and Theme exist now, and Preview has its own
    screen; what is missing (the go-live action) shows on the Launch step.
  - Readiness types gain PAGE and NAVIGATION, with links to the Page builder and the Navigation editor; theme issues
    link to App settings → Appearance.
- Interpretation: readiness checks only ACTIVE items, so a step with drafts only is "To do", not "Ready".
- Checked: `vue-tsc -b` clean. Not run: the screen signed in (needs the owner's sign-in), the window-size check, e2e.

## D-129 (2026-12-09) — Navigation editor: prototype rows and "Preview in app"

- Type: implementation (owner request: a better Navigation design, and the preview as a button as in the content
  editors)
- Spec: `12` §3 Navigation editor; prototype `iGuide CMS.html` → Navigation.
- Decision:
  - The menus are card-style tabs with what each holds ("4 items · every surface", "1 link · one level").
  - An item is one row, as in the prototype: drag handle, label, an arrow and a chip naming what it opens
    ("POI · Kouros of Naxos", "Heading · 2 under it"), its status when not active, its warning inline (the row's border
    turns amber), then Labels and drawn icons: out one level, under the item above, up, down, change what it opens,
    remove. The position dropdown is gone; up and down stay the keyboard way to reorder, and drag still works.
  - "+ Link" and "+ Heading" are the app's pill buttons; the note says Pages are added from a page's "In menus" card.
  - The side preview is replaced by "Preview in app" in the head, the content editors' pop-up card (960px, the
    window's height, D-123) with Mobile, Web and Kiosk and the whole stand-in app with the menus as they stand. The
    "Labels in" language choice is removed (owner request): the rows show the labels in the default language, and
    each row's Labels panel edits every language.
  - The menu uses the screen's full width under the title, like the other screens.
- Checked: `vue-tsc -b` clean. Not run: the screen signed in (needs the owner's sign-in), e2e (the Navigation e2e tests
  of F19 may refer to the removed position dropdown).

## D-130 (2026-12-09) — The editors' "Preview in app" draws the form inside the whole app, menus included

- Type: implementation (owner request: "add the navigation everywhere in the visitor app")
- Spec: `12` §3 Preview, Navigation editor; `03` §13; `04` §9–11.
- Decision: the content editors' and the Page builder's "Preview in app" card no longer draws its own shell with a
  fixed menu of the content kinds and no footer. It draws the stand-in app of Visitor app → Preview (`PreviewApp`)
  opened on the editor's live form (a new `start` screen over Home), so every preview of the visitor app shows the
  Project's main menu (header menu, bottom bar, working burger, kiosk tiles as App settings say), its footer links,
  search, feedback and the language switcher. The saved content (drafts included) and the menus load when the card
  opens; until then, or when they cannot be loaded, the form shows alone with a note. Menus, references and stops open
  the saved content; Back returns to the form; Home leaves it. Maps on the form are still completed from the saved
  content (D-086).
- Checked: `vue-tsc -b` clean. Not run: signed in (needs the owner's sign-in), e2e (`editor-preview`,
  `guide-reference` and `navigation-editor` open this card).

## D-131 (2026-12-09) — Map limits are applied without animation

- Type: fix (owner report: the map in "Preview in app" on Web showed a small blank grey rectangle, no base map, no
  pins)
- Decision: `GeoMapCanvas` sets the visitor map's zoom floor and area (D-087, D-092) through the map options and an
  unanimated zoom and pan, instead of Leaflet's `setMinZoom` / `setMaxBounds`, which animate into the new limits. On a
  resize (the pop-up opening, Mobile → Web) that animation raced the unanimated refit and left the MapLibre base map
  shrunk mid-zoom. The view is still kept inside the area after every move, without animation.
- Checked: `vue-tsc -b` clean. Not checked: the fix in the browser (cause inferred from the screenshot and the
  Leaflet and MapLibre layer code; the signed-in preview could not be driven from this session).

## D-132 (2026-12-09) — A Place's map shows only the routes that pass through it

- Type: implementation (owner report: "Πεζοπορία στα Ιόνια νησιά" showed on every Place's map in "Preview in app";
  it belongs to Κέρκυρα only)
- Spec: silent on which routes a map shows (`03` §9 Route has no Place; `03` §7 maps). Routes have no Place of their
  own, so the CMS derives it from the stops.
- Decision: a map that belongs to a Place lists and draws a route only when at least one of its stops is a point of
  interest placed on that map, or whose Place is that Place or a place inside it (any depth). A map of no Place still
  shows every route. One rule in `visitorMapItems` (`areaPlaceIds`, `placeWithInside`), used by Preview in app and
  Visitor app → Preview, the Place editor's map, and the Map editor, so the editors show what visitors will see.
- Checked: `vue-tsc -b` clean. Not checked signed in.

## D-133 (2026-12-09) — Visitor app → Launch

- Type: implementation (owner request "implement the Launch page, read the specs"; scope chosen by the owner:
  the status endpoint in the backend first, then this screen; packages and history later)
- Spec: `12` §3 Launch; `03` §2 (Application status, transition matrix); `07` §14 (readiness); backend D-050.
- Decision: one screen, title on the left and full width like the others:
  - a three-step strip with live state: "Fix what blocks you" (done when readiness has no blocking issue), "Set the
    app LIVE" (done while LIVE), "Generate a package" (later: not available);
  - Readiness: the blocking issues, then the warnings (six until "Show all N warnings", `12` §3), each with the
    Resource title, its kind, the language, the plain sentence of `describeIssue`, and a "Fix" link to where it is
    fixed (`issueLink`). "Recheck" in the head reruns the checks, with "Checked just now";
  - Application status: the chip, what the status means for visitors, and only the moves allowed from it: Activate
    (DRAFT), Suspend and Deactivate (LIVE), Resume and Deactivate (SUSPENDED). Activate and Resume are disabled
    while anything blocks, with "Blocked by N readiness issues" linking to the list; Suspend and Deactivate ask for
    confirmation, Suspend in red. A `422` on going live reloads readiness, a `409` reloads the status; the menus and
    content screens reread the settings afterwards;
  - the status history and Deployment Packages say "not available yet" (G-043). No preview links: the specs
    removed them (`02` §13), so the Launch subtitle no longer names them;
  - the Overview's Launch step and its "Fix N problems" next step open Launch.
- Checked: `vue-tsc -b` clean. Not run signed in; no e2e test yet.

## D-134 (2026-12-09) — The Visitor app Overview is removed

- Type: implementation (owner request: "remove 'overview' page")
- Supersedes: D-128 and the Overview parts of D-133.
- Decision: the Overview screen, its sidebar item under Visitor app, its route (`/overview`, which now falls back to
  the Project's dashboard like any unknown section), `OverviewView.vue` and `workspace/overviewSteps.ts` are removed,
  and `e2e/screens.spec.ts` no longer visits it. `platform/overview.ts` (content counts) stays: the Dashboard uses it.
  What the Overview showed is elsewhere: what blocks going live and the status in Launch, the content counts on the
  Dashboard. `12` §3 lists a "Visitor app overview"; dropping it is the owner's call and is not raised as a spec
  change.
- Checked: `vue-tsc -b` clean.

## D-135 (2026-12-09) — Navigation: no "+ Heading" button

- Type: implementation (owner request: remove "+ Heading" from Navigation)
- Supersedes: the heading button of D-055 and D-129.
- Decision: the Navigation editor adds links only. The "+ Heading" button and its "Add a heading" dialog are removed.
  Headings already in a main menu (`GROUP` items) still show, with their labels, indenting, moving and removal, and
  the visitor app still draws them; the backend still accepts them. `e2e/navigation-editor.spec.ts` makes its
  heading through the API.
- Checked: `vue-tsc -b` clean.

## D-136 (2026-12-09) — The preview draws no Feedback link in the footer

- Type: implementation (owner request: remove "Σχόλια" from the preview's footer)
- Decision: the stand-in visitor app (`PreviewApp`, used by Visitor app → Preview, App settings, Navigation and every
  "Preview in app") no longer draws the Feedback word in its footer when App settings put feedback there; the footer
  shows only the footer links of Navigation, and none at all without them. The App settings choice itself is
  unchanged (`04` §9 `feedback` is still saved); only the stand-in stops drawing it.
- Checked: `vue-tsc -b` clean.

## D-137 (2026-12-09) — The Translation workspace is part of App settings → Languages

- Type: implementation (owner request: integrate "Translations" into App settings → Languages)
- Supersedes: the Translations sidebar item of D-021 (the workspace itself is unchanged).
- Decision: the Languages tab shows the Project's languages, then the Translation workspace under them (heading
  "Translations": the matrix by language and the side-by-side editor, as before). `TranslationsView.vue` became
  `components/translations/TranslationWorkspace.vue`, a section instead of a page. The "Translations" item under
  Visitor app is removed; `/translations` redirects to Languages, and the Dashboard's links open Languages. The
  workspace starts again when a language is added, removed or made default, so it always translates into the current
  languages (an unsaved translation is lost then; leaving the page still asks first). The Languages subtitle names
  both jobs. `12` §3 keeps the Translation workspace as its own screen; moving it is the owner's call and is not
  raised as a spec change.
- Checked: `vue-tsc -b` clean.

## D-138 (2026-12-09) — The region home of the "Several sites in one app" styles

- Type: implementation (owner design: the Aegean Network mobile home, the "Κέρκυρα" screen)
- Decision: with a style of the NETWORK group (`STYLE_GUIDE`; Aegean Network today, any later style in the group, a
  fine-tuned preset kept by its key: `PreviewTheme.styleKey`, `isNetworkStyle`), a Place opens on a phone as one
  region of the network (`components/preview/RegionScreen.vue`), in the editors' Preview in app and on the Preview
  page. Order: the hero edge to edge under a transparent header (solid once scrolled past it), a chip "Place ·
  parent" and the title over it; count cards; the summary in the heading face and accent colour; the description
  clamped to three lines with Read more; Photos (one large, one beside it, "All (n)"); points of interest and guides
  as carousels (guides with a "Guide" badge); routes as rows with duration, distance and stops; events soonest first
  with a date badge; any visit notes; a glance of the map; "Open map" kept at the foot, opening the full visitor map.
  The Place's own texts and media come from the model (the live form in the editor); what the region holds comes
  from the saved content: points of interest of the Place and the places inside it, routes with a stop among them
  (D-132), guides with a block pointing at one of them or at a place of the region, events of those places. Other
  styles, other surfaces and other screens are unchanged; the Places, POIs and other screens of the network styles
  are later slices.
- Revised the same day to the owner's screenshots: a white round back button and a dark round language chip float over
  the hero (the bar turns to the page colour once scrolled); counts in the theme's colours; photos as a carousel;
  point-of-interest cards with their Category; route rows "Route · km · stops" with a chevron; guide cards with
  "Includes" and what they point at (points, routes, events); events with their venue (point of interest, else
  place) and time; the map count in the secondary colour; "Open map" after the map instead of pinned; "All (n)" in
  the gender Greek needs (Όλα, Όλες, Όλοι). Cards in a row keep their own height (the stretched cards came from
  `block` cancelling `line-clamp`).
- Then the region's points-of-interest page (owner screenshot), opened from "All (n)" on the region home: an eyebrow
  "PLACE · n points", the heading, the Categories in a sentence, filter chips "All n" and one per Category with its
  count, "Showing n of m", and a two-column grid of cards. A "Map" button in the header opens the whole map. Both
  pages are screens of the preview's stack (`{ kind: "region", placeId, view }`), so the header's back button walks
  back to the region home; the region screens use the editor's live form when it is the same Place.
- Then the region's routes page (owner screenshot, 2026-12-10), opened from "All (n)" on the routes: the same eyebrow,
  heading and Category chips, a fixed line ("Every route passes points of interest of the area"), and full-width
  cards with the image, the distance on it, the title, and chips for stops and Category; "Map" in the header.
- Then the region's guides page (owner screenshot, 2026-12-10), opened from "All (n)" on the guides: eyebrow
  "PLACE · n guides", heading, a fixed line ("Each guide brings together points of interest, routes and events"),
  and full-width cards with the image and the "Guide" badge, the title, "Includes" and what the guide points at.
- Then the region's events page (owner screenshot, 2026-12-10), opened from "All (n)" on the events: eyebrow
  "PLACE · n events", heading, a fixed line ("The coming events of the area, by month"), and every event of the
  region soonest first (by its next date, else its last) under month headings ("ΙΟΥΝΙΟΣ"; the year added when it
  is not the current one), each row as on the region home: date badge, title, venue and time, chevron. The owner's
  line names the place ("στην Κέρκυρα"); a fixed line is used because the article depends on the name.
- Then the region's photos page (owner screenshot, 2026-12-10), opened from "All (n)" or by tapping a photo on the
  region home (at that photo): eyebrow "PLACE · n photos", heading, the photo large and edge to edge with previous
  and next buttons and an "i / n" counter, its caption under it (the Asset's caption in the language, else its title;
  `PreviewImage.caption`), then "All photos" as a two-column grid where the shown one is ringed. No "Map" button.
- Checked: `vue-tsc -b` clean; a rendered harness at 390×844 with sample content (hero, counts, carousels, events,
  map glance, open map). Not checked signed in.

## D-139 (2026-12-10) — An Event date may have a start only

- Type: implementation (owner request: "When creating an event, I want the end date to be an optional field"); the
  backend change landed first (backend D-051, spec change Q-024 there)
- Decision: in the Event editor the "Ends" column reads "Ends (optional)"; an empty end saves as `endsAt: null`, and
  "Set when it ends." is gone ("It must end after it starts." stays when both are set). Without an end a date is a
  start time only and is over at the end of its start day in the Project timezone (`effectiveEnd` in
  `platform/events.ts`): the row's "Ended" tag, the list's "next" date. "Add date" and "Repeat weekly" copy a
  start-only row as start-only. Dates read as the start alone without an end: the list
  (`formatOccurrence`), the editor's preview, and Preview in app (Dates list).
- Checked: `vue-tsc -b` clean. Not checked signed in; the running backend needs the rebuild to accept a missing end.

## D-140 (2026-12-10) — The route page of the "Several sites in one app" styles

- Type: implementation (owner design: the route page of Aegean Network, "Πεζοπορία στα Ιόνια Νησιά"; "the app
  generally supports multiple languages")
- Decision: on a phone with a NETWORK-group style (D-138), a Route opens on `components/preview/RouteScreen.vue`,
  in Preview in app (the Route editor's live form) and on the Preview page:
  - the route's map edge to edge at the top, without controls, the dotted route line, the stops numbered and the
    first and last lettered in the route colour ("Α"/"Τ" in Greek, "S"/"F" in English; `CanvasMarker.colour`); an
    indoor route or one without placed stops shows its hero image instead. The app's header floats over it with
    the round back button, "Open map" (the whole map, interactive) and the language chip;
  - the page as a sheet over the map's foot: a chip "Route · place" (the place of the first stop), the title,
    four facts (distance, stops, type, Category; any missing one left out), About (description, else summary),
    photos, the stops in order with a badge on each thumbnail and "Start / Stop n / Finish · Category", "Before you
    start" when written, "Included in the guide" (guides with a block pointing at the route, with what each
    includes), and "Start the route", which walks the stops one at a time (RouteStops, D-095);
  - the Route's texts, facts and stops come from the model (`PreviewModel.routeId` added); its Category, place and
    guides from the saved content.
- Languages: every label is in `strings.ts` for English and Greek (English for any other language, as the rest of
  the preview); headings of longer texts go through `networkContent.textHeading`, also used now by the region home.
  Content follows the previewed language with the default-language fallback marked for the author. The general
  preview screens still show English headings ("Visit", "Before you start") in any language; not changed here.
- Shared with the region screen: `components/preview/networkContent.ts` (Category names, what a guide includes).
- Checked: `vue-tsc -b` clean; a rendered harness at 390×844 in Greek and in English (page, scrolled, walk).
  Not checked signed in.

## D-141 (2026-12-10) — The kiosk of the "Several sites in one app" styles

- Type: implementation (owner design: the kiosk place page and map page of Aegean Network; owner answers the same
  day: "Other areas" lists the sibling places with a generic label, the Preview page starts on a place chooser that
  "Home" returns to, detail pages in two columns)
- Decision: on a KIOSK surface with a NETWORK-group style, PreviewApp hands the screen to
  `components/preview/kiosk/NetworkKiosk.vue`, with its own shell and stack:
  - header in the primary colour: a back button on inner screens (not in the owner's images; without it the map
    page had no way back but Home), the title (the app name; "Place · Map" on the map page), and the Project's
    languages as pills. On the Preview page a pill switches the preview's language (`language` emit); in an
    editor's Preview in app the language follows the editor's own switch;
  - footer: "Home", a hint ("Touch a card to see more", "Touch a result to see it on the map", "Touch it again to
    open it"), and the screen's button: "Other areas" (place page, when it has siblings), "Clear" (map), "Back";
  - screens: the place chooser (`KioskChooser`: the top-level places, descending while exactly one has places
    inside; the siblings for "Other areas", the current one ringed), the place page (`KioskRegion`: hero, four count
    cards as tabs, the chosen list beside a map glance with "Open map"), the map page (`KioskMap`: tabs by kind with
    colours and counts, Category chips, points of interest as pins, routes as dotted lines, events as green diamonds
    at their point of interest or place, its own legend, zoom only, results as cards; the first touch selects and
    fits the map, the second opens), and the pages of points of interest, routes, guides and events
    (`KioskDetail`: hero with the kind, then texts, facts, photos, a route's stops with lettered ends and "Start the
    route", lists and links on the left; on the right the item's map: a pin, a route's line, an event's place, a
    guide's points and routes);
  - what a place holds comes from `networkContent.regionContent` (shared with the phone, D-138) through
    `kiosk/kioskItems.ts`; an event pin kind (`PinKind "event"`, `.ig-pin--event`) is added to the map;
    `PreviewModel.target` names what a page shows, set by every model builder and editor.
- Languages: every label in `strings.ts` (English and Greek); section headings through `networkContent.textHeading`,
  which now covers the model's list headings too ("Dates", "Where", "See also"...). Guide reading time (an English
  fact) is not shown on the kiosk.
- Not covered: idle return to Home, kiosk search, the web surface for these styles.
- Checked: `vue-tsc -b` clean; a rendered harness at 600×1066 (the kiosk card): chooser, place page and its tabs,
  map page with a chip and a selected result, a point of interest, a route in Greek and English, Back and Home.
  Not checked signed in.

## D-142 (2026-12-10) — The phone map of the "Several sites in one app" styles

- Type: implementation (owner design "Γ · Χάρτης" in the exported design project "Overview page redesign"; owner:
  "that's what I want, you did something else", for the mobile)
- Decision: a region's map on a phone (`RegionMap.vue`, opened from "Open map" and the list pages' "Map") replaces the
  generic visitor map (D-138): the map fills the screen; the floating header holds back, a search pill ("Search this
  area", filtering by title, accents ignored) and the language; chips choose what shows (All, Points, Routes, Events,
  with counts and colour dots); points of interest are pins in the theme's colour, events green pins, routes dotted
  orange lines; only "My location" stays, above a sheet that names the region, counts the results and lists them
  ("Point of interest · Beaches", "Route · 10.7 km · 6 stops", "date · venue"), each opening its page. Items come
  from `kiosk/kioskItems.ts`, shared with the kiosk (D-141).
- The maps' look follows the design on every network screen (phone map, place page glance, route page, kiosk):
  `GeoMapCanvas app` draws plain dots with a white rim and routes as thick orange dashes (#D2542D) over a white
  edge; the colours are fixed by kind as in the design, not taken from the theme: points of interest #4A1FA8,
  events #1F8A55 (diamonds on the kiosk, dots on the phone), a route's middle stops #5E5848. The CMS's own maps keep
  their look. `GeoMapCanvas framePadding` keeps the content clear of what floats over a map.
- The route page's map is as tall as in the design (26em) and runs behind the header, the route framed below the
  buttons (owner: "the map should get behind").
- The phone map hides the bottom menu bar, as in the design; "My location" is a purple rounded square.
- Kiosk map: the legend reads "Points"; the chosen category chip is purple, as in the design.
- Also: a place or point without coordinate fields no longer breaks the kiosk and phone maps.
- Checked: `vue-tsc -b` clean; the rendered harness at 390×844: all, routes only, and a search. Not checked signed in.

## D-143 (2026-12-10) — The event page of the "Several sites in one app" styles

- Type: implementation (owner design: the event page on a phone, "Πάσχα στην Κέρκυρα")
- Decision: with a NETWORK-group style on a phone, an Event opens on its own page (`EventScreen.vue`) under the
  floating header: the hero edge to edge with "Event · place" and the title; a date card (the next date not yet
  over and not cancelled, else the last: day, month and year in a purple block, the weekday, date and time, then
  "until" its end, only the time when it ends the same day); "Other dates" when there are more; About (the summary
  as a lead, then the description); a booking button when set; Where (the point of interest and place on the right,
  the location text, a map of the venue with a green diamond and "Open map" to the place's map, D-142); See also
  (its place, point of interest and route, with image, kind and parent); then photos, audio and video.
- The page needs the dates as times and the venue, not the English list the generic screen shows: `PreviewModel.event`
  carries them, from the saved Event and from the Event editor's live form.
- Also: the glance maps of the place page and the event page fill their boxes (an em height measured against the
  map's own smaller font left a band), and their credits fit on one line.
- Checked: `vue-tsc -b` clean; the rendered harness at 390×844 (Greek). Not checked signed in.

## D-144 (2026-12-10) — The route walk of the "Several sites in one app" styles

- Type: implementation (owner: "I want the same design here also. When I start a route")
- Decision: "Start the route" on the route page (D-140) walks the stops in the page's own look instead of the generic
  walk (`RouteStops`, which other styles keep): the route's map edge to edge behind the floating header, in the app
  look (D-142), the current stop's pin ringed and a pin touched jumps to its stop; then a sheet over the map's foot
  with Close, "Stop n of N" and a bar of one segment per stop (the ends orange), the stop's lettered badge with
  start / stop n / finish and its Category, its title in the heading face, its image, the route's note for it, its
  text, "View details" and "Directions", and Previous / Next (Finish on the last) pinned to the foot.
- The floating header on these screens draws the burger and the header search as round white buttons, like back,
  instead of the plain ☰ and "SEARCH"; they keep working.
- Checked: `vue-tsc -b` clean; the rendered harness at 390×844 with the burger menu and header search: the first and
  second stops. Not checked signed in.

## D-145 (2026-12-10) — The preview organised by theme; the Aegean point-of-interest page

- Type: structure and implementation (owner: "it's very important to organise the themes. This is the aegean theme";
  owner design: the point-of-interest page on a phone)
- Decision (structure): each theme with a design of its own has its screens in
  `src/components/preview/themes/<design>/`, and the registry `themes/index.ts` (`designOf(styleKey)`) names the
  design a style shows. `PreviewApp` switches the theme's screens on `designOf(...)`, not on the style group, so only
  Aegean Network (style key `aegean-network`, kept by a fine-tuned preset) gets the Aegean screens; every other style
  shows the generic preview until it has its own design (Gallery House, from the same design package, will be
  `themes/gallery-house/`). `isNetworkStyle` is removed.
  - `themes/aegean/content.ts` (was `preview/networkContent.ts`), `themes/aegean/items.ts` (was
    `preview/kiosk/kioskItems.ts`: items, `frameOf`, the map colours);
  - `themes/aegean/mobile/`: RegionScreen, RegionMap, RouteScreen, EventScreen, PoiScreen;
  - `themes/aegean/kiosk/`: AegeanKiosk (was NetworkKiosk), KioskChooser, KioskRegion, KioskMap, KioskDetail.
  - The shared preview (`PreviewApp`, `ResourceContent`, `RouteStops`, `DeviceFrame`, `strings.ts`) stays in
    `preview/`. D-138 to D-144 name the files by their old paths.
- Decision (page): on a phone, an Aegean point of interest opens on its own page (`PoiScreen.vue`): the hero under
  the floating header with "Point of interest · place, parent", the title and, for a route's stop, "Stop n on
  «route»" (the first route holding it, which it opens); About (the summary as a lead, then the description);
  Photos as a rail with their count, each opening full screen (previous / next, its caption, Close); On the map
  (the point alone, as a purple teardrop with its name, `PinKind "drop"`; owner: "just the poi, and not any route";
  "Open map" to the place's map); On these routes ("Route · 10.7 km · stop 1 of
  3"); Where (its place); then "When you are there", Accessibility, audio and video. `PreviewModel.poi` carries its
  place, Category and position, from the saved point and the editor's live form.
- Owner: "the letters of the descriptions should not be bold, only the headers": on every Aegean screen the summary
  lead (place, event, point of interest, kiosk pages) and a stop's note in the walk are regular weight, still in the
  heading face and larger; headings, titles and names stay bold.
- Checked: `vue-tsc -b` clean; the rendered harness: the point-of-interest page (390×844, Greek), the phone map and
  the kiosk after the move, and the generic preview with `gallery-house`. Not checked signed in.

## D-146 (2026-12-10) — The burger menu as a full screen in the theme's colour

- Type: implementation (owner: "when I select it, elements of the screen that should be hidden appear behind it";
  "change the colour of the menu to a blue background")
- Decision: the visitor app's burger menu (`04` §11 `mobileMenu: BURGER`) opens over the whole app instead of as a
  panel under the header: the theme's main colour (Aegean Network's dark blue) with its contrasting text, the app's
  logo and name with a round Close (Esc too), then Home and the PRIMARY Navigation one below the other, thin light
  rules between them, a heading's entries indented under it, the current screen marked. Nothing of the screen
  behind shows, the floating header's buttons included. It is the shell's menu, so every style gets it.
- Checked: `vue-tsc -b` clean; the rendered harness at 390×844 with the burger menu, over the Aegean route page:
  opened and closed. Not checked signed in.

## D-147 (2026-12-10) — Search only on a region's home, within the region

- Type: implementation (owner: "the search bar will appear only on the home page of each region, and it will search
  only for entities within that place; remove it from everywhere else")
- Decision: on a phone with the Aegean theme the shell's header search (`04` §11 `search: HEADER`) is not shown on any
  screen. A region's home has a search bar in its floating header, between back (and the menu) and the language;
  what is typed replaces the home with `RegionSearch.vue`: the region's title, the count, and its points of interest,
  routes, guides and events whose title matches (accents and case ignored, the same items as the region's lists and
  map, `themes/aegean/items.ts`), each opening its page; "No results." when none. Clearing it brings the home back;
  leaving the home clears it. The region map keeps its own search pill, part of its design (D-142), which filters
  the map.
- Other styles keep the shell's header search.
- Checked: `vue-tsc -b` clean; the rendered harness at 390×844 with header search on: the home, a search with two
  results and one with none, a result opened (no search on the route page). Not checked signed in.


## D-148 (2026-12-11) — The Aegean theme on the web

- Type: implementation (owner: "can you now design the web?", with the design package's artboards "Κέρκυρα — web" and
  "Χάρτης — web"; asked how far to go, the owner chose all web pages)
- Decision: a WEB surface with the Aegean theme shows its own pages, in `themes/aegean/web/`:
  - the place page (`WebRegion.vue`), to the design: breadcrumb, the title with "Place · parent" and "Open map", four
    counts that scroll to their sections, a large photo and a second with "All photos (n)", the tab row, About beside
    the map, then Guides (two a row), Routes (three), Points of interest (four, up to eight) and Events (three), each
    with "All (n) ›";
  - the map (`WebMap.vue`), to the design: the filters and results on the left (search within the place, the kind
    chips with counts, the Category select, cards with the coloured kind; "Nothing matches these filters." with "Clear
    filters"), the map at full height on the right; what the filters leave out stays in place, faint (a new `faded`
    state on map pins and routes); a chosen result grows and gets a card with "Details" and "Close"; zoom and "My
    location" as rounded squares, the legend at the bottom left;
  - pages designed to match, as no artboards exist for them: the "All (n)" lists (`WebList.vue`, Category chips for
    points and routes, a photo grid), and the point of interest, route, event and guide pages (`WebPoi`, `WebRoute`,
    `WebEvent`, `WebGuide`): the same head, the same photos, then the page's texts on the left and its map and
    related items in a column on the right. The route has no walk on the web; its stops are listed in order.
  - the shell's web header takes the design's look: the serif wordmark (the place's name on its map), the PRIMARY
    links light on the dark bar with the current one underlined in lilac, an outlined language pill. No header search
    (D-147).
- The phone and web pages share their data: `themes/aegean/cards.ts` (a region's cards, the breadcrumb) and
  `usePoiPage`, `useRoutePage`, `useEventPage` (moved out of the phone screens unchanged); the photo viewer is
  `themes/aegean/PhotoViewer.vue`. `ResourceContent` gained `bare` (only the blocks), so a theme page's media no longer
  shows "No title".
- Checked: `vue-tsc -b` clean; a rendered harness of the web card (1024×700): the place page top to bottom, the photo
  viewer, the map (all, routes only, a Category, a chosen result, nothing found), the lists, and the point of interest,
  route, event and guide pages; the phone and kiosk once each. Not checked signed in.

## D-149 (2026-12-14) — The Gallery House home on the phone

- Type: implementation (owner: "that's the main page of the gallery theme, on the mobile. Can you implement it?",
  with the package's artboard `GHMobile.dc.html`; asked, the owner chose the design's fixed tabs, only the home this
  round, and "add opening hours")
- Decision: a phone with the Gallery House style (`gallery-house`, now in the theme registry as `gallery`) opens on
  the museum's home, `themes/gallery/mobile/GalleryHome.vue`, to the design:
  - the museum is the indoor Place the app opens on when it is a BUILDING, else the first top-level BUILDING; its
    floors are the FLOOR places under it, its rooms the ROOM places inside it, its exhibits the points of interest in
    it, and its guides, routes and events those that point at them (`themes/gallery/content.ts`);
  - the hero (wordmark and language over the near-black band with the museum's hero faint behind; "Museum · n
    floors · n rooms"; the title and summary), "Scan an exhibit" and "or type the exhibit's code", four counts that
    lead to their sections, About, the floor plan with a chip per floor and the exhibits placed on it, Guides and
    the Collection as rails, Routes (exhibits, minutes, "Rooms 1–4", "With audio" when the route or a stop has an
    audio asset) and Events as rows; "All (n)" opens today's lists;
  - the design's fixed tabs on every screen of the Gallery phone: Home, Collection, the raised Scan, Floor plan (the
    first floor with a plan), Routes, in place of the shell's bar and burger;
  - Scan and the code open a sheet: the preview has no camera, so it says where the app's camera opens; an exhibit's
    code (`03` §6) opens it, an unknown code says so.
- The preview data now includes the floor plans (`listFloorPlans`).
- Opening hours have nowhere to live (G-044); Q-013 proposes structured weekly hours on an indoor Place. The line
  stays out until then.
- The other pages (collection, plan, guides, guide, exhibit) stay generic until their designs are built.
- Checked: `vue-tsc -b` clean; a rendered harness at 390×844 (a museum, two floors, four rooms, six exhibits with
  codes, two floor plans, routes with audio, guides, events): the page top to bottom against the design, the floor
  switch, the code sheet with an unknown and a known code, each tab; the Aegean phone unchanged. Not checked signed
  in.

## D-150 (2026-12-14) — The Gallery House floor plan on the phone

- Type: implementation (owner: "that's the floor plan", with the package's artboard `GHPlanMobile.dc.html`)
- Decision: on a Gallery House phone, the Floor plan tab, the home's "Open ›" and its plan lead to a new screen,
  `themes/gallery/mobile/GalleryPlan.vue` (screen kind `plan`), to the design:
  - back, "Floor plan" in the heading face and the language; a button per floor with its rooms ("Rooms 1–2"); the
    kind chips (All, Exhibits, Routes, Events, only those the floor has);
  - the floor's plan image with the exhibits as purple dots, the routes as orange dashes through their stops placed
    on it, the events as green diamonds (at their placed exhibit, just beside its dot, or at their placed room);
    what the chips or the chosen room leave out fades;
  - a chosen exhibit's card over the plan's foot: its image, title, room and Category, "Listen" when it has audio
    (else "Details"), either opening the exhibit, and "Close";
  - only the list under the plan scrolls: the floor's rooms ("Room 1 · Figurines", n exhibits; the theme is the
    Category most of its exhibits share), the routes that pass it and its events; a chosen room shows its exhibits
    under a back button, each choosing itself on the plan.
- Data: `floorPlanOf` in `themes/gallery/content.ts`, from the floor's Floor Plan (`03` §8) and its positions.
  `roomsLine` now writes neighbouring rooms as a range ("Rooms 1–2"), as the design does.
- Not as designed (G-045): plans have no room outlines, so rooms are chosen from the list or at their point; there
  are no service points, so no "Υπηρεσίες" chip.
- Checked: `vue-tsc -b` clean; the rendered gallery harness at 390×844: from the tab and from the home, both floors,
  each chip, a room, an exhibit with and without audio, opening it, back home; the home unchanged but for "Rooms
  1–2". Not checked signed in.

## D-151 (2026-12-14) — The Gallery House guides list on the phone

- Type: implementation (owner design `GHGuidesMobile.dc.html`, "οδηγοί (κινητό)")
- Decision: on a Gallery House phone the list of guides (the home's "All (n)") is
  `themes/gallery/mobile/GalleryGuides.vue`, to the design: back and the language; the wordmark and "n guides" as
  an eyebrow, "Guides" in the heading face and a line on what a guide is; a card per museum guide with its hero image
  (else a lavender tile with a book), the "Guide" chip, "≈ n′" from its estimated reading time, its title, summary,
  "Includes" and the exhibit, route and event counts. A card opens the guide (the generic page until its own
  design). The guides are those of `museumContent`, now with their summary and minutes.
- Not as designed (G-046): guides have no audience, so the line before the time is left out.
- Checked: `vue-tsc -b` clean; the gallery harness at 390×844: from the home, scrolled, opening a guide, back twice
  to the home. Not checked signed in.

## D-152 (2026-12-14) — The Gallery House guide page on the phone

- Type: implementation (owner design `GHGuideMobile.dc.html`, "οδηγός (κινητό)")
- Decision: on a Gallery House phone a guide (from a card, or when the app opens on it) is
  `themes/gallery/mobile/GalleryGuide.vue`, to the design:
  - a 400-high hero (the guide's image, else a lavender tile with a book) darkened at the foot, with back and the
    language on top and "Guide · ≈ n′" and the title at the foot;
  - "Start the guide": its first route, else its first exhibit;
  - "Includes" with its counts, the summary as the introduction;
  - its route rows, a two-column grid of its exhibits ("6 of 12", then "All the guide's exhibits (12) ›" shows the
    rest in place) and its events;
  - "Where in the museum": each floor holding its exhibits, with that floor's plan, the guide's exhibits as dots and
    the others faint; a plan opens the floor plan (D-150) on that floor.
- The guide's own TEXT blocks follow the introduction (through `ResourceContent`). The design has no place for them,
  but they are the guide's content.
- Data: `guideContent` in `themes/gallery/content.ts`, from the guide's REFERENCE blocks in their order, reusing
  `museumContent`'s rows and `floorPlanOf`.
- Not as designed: the audience in the chip (G-046). Per-room counts drawn inside room shapes need room outlines
  (G-045), so the dots show the guide's exhibits instead.
- Checked: `vue-tsc -b` clean; the gallery harness at 390×844: top, scrolled, all exhibits, a plan to the floor
  plan and back, start to the route. Not checked signed in.

## D-153 (2026-12-14) — The Gallery House collection on the phone

- Type: implementation (owner design `GHCollectionMobile.dc.html`, "συλλογή (κινητό)")
- Decision: on a Gallery House phone the list of points of interest (the Collection tab, the home's "All (n)") is
  `themes/gallery/mobile/GalleryCollection.vue`, to the design:
  - back and the language; the wordmark and "n exhibits", then "Collection";
  - search by name or code, with the QR button opening the code sheet;
  - the room chips ("All rooms", "Room 1 · Figurines", only rooms holding exhibits) and the Category chips;
  - "Showing n of m exhibits" (m: the room's, or the museum's);
  - a two-column grid of exhibits with their code badge, title, and room · Category, twelve at a time with "More
    exhibits";
  - "No exhibit matches these filters." with "Clear filters".
- Data: `museumContent`'s exhibit rows now carry the code and the Category; the rooms come from `floorPlanOf`.
- Not as designed (G-047): no material or period, so the second row is Categories, and the card has no material and
  period line.
- Checked: `vue-tsc -b` clean; the gallery harness at 390×844, with 14 exhibits: from the tab, more, a room then a
  Category (no match), clear, a search by code, opening an exhibit, the QR button. Not checked signed in.

## D-154 (2026-12-14) — The Gallery House exhibit page on the phone

- Type: implementation (owner design `GHObjectMobile.dc.html`, "έκθεμα (κινητό)")
- Decision: on a Gallery House phone one of the museum's points of interest is
  `themes/gallery/mobile/GalleryExhibit.vue`, to the design:
  - a 420-high image on beige with back and the language; at its foot "Scanned · code" in green when it was opened
    from the code sheet (the detail screen's note), else its code;
  - the title and "Room · Category";
  - its narration (`AUDIO_NARRATION`) as a black player: play and pause, "Audio description · language", the time,
    and a bar that seeks;
  - the summary as the serif lead, the description, then any instructions and accessibility notes;
  - "Next on the route · route": the next stop after it on the first route that goes on from it;
  - "Details" (code, and room · Category · floor);
  - "Where it is": its floor's plan with its dot ringed, "Floor plan ›" to the floor plan (D-150) on that floor;
  - "In the same room": the room's other exhibits, two to a row, scrolling sideways.
- Data: `exhibitContent` in `themes/gallery/content.ts`; the texts and media through `usePoiPage`, as on the
  Aegean phone.
- Not as designed (G-047): no period or material in the line or the details.
- Checked: `vue-tsc -b` clean; the gallery harness at 390×844: from the collection, scrolled, "Floor plan ›", by
  code (the green chip), the narration playing (a local test file; its time advanced). Not checked signed in.

## D-155 (2026-12-14) — The Gallery House web pages

- Type: implementation (owner: "now the web"; the package's `GHWeb`, `GHPlanWeb`, `GHGuidesWeb`, `GHGuideWeb`,
  `GHCollectionWeb` and `GHObjectWeb` artboards)
- Decision: on the WEB surface with the Gallery House theme, the museum's screens are `themes/gallery/web/`, to the
  designs, with a shared look in `web.css` (`gw-`):
  - `GalleryWebHeader`, on every screen in place of the generic header: the wordmark, the design's fixed links (Home,
    Collection, Routes, Visit: the floor plan), the Project's languages as pills;
  - a black footer with the wordmark and the app's FOOTER links (the design's "Hours · Tickets …");
  - `GalleryWebHome`: the two-part hero with "The collection" and the first route with audio, the counts, About with
    the phone card beside the floor plan, guides, routes, the collection and events;
  - `GalleryWebPlan`: the panel (crumbs, floors, kind chips, the list) beside the plan, with zoom, a legend and a
    chosen exhibit's card;
  - `GalleryWebGuides` and `GalleryWebGuide`: the wide guide cards, then the guide's card with "Start the guide" and
    the phone hint, its own text, its route and events beside where its exhibits are, and its exhibits, eight at first;
  - `GalleryWebCollection`: crumbs, "n exhibits in m rooms and f floors", "See on the floor plan", the filter card
    (search, rooms, Categories), four across, twelve at a time;
  - `GalleryWebExhibit`: the image with its code beside the room line, title, narration, texts, details and the next
    stop on a route; then where it is beside the same room.
- Shared with the phone, so one logic serves both: `usePlanState`, `useCollection`, `NarrationPlayer` and `PlanImage`
  (extracted from the phone screens, which look as before).
- Routes and a route have no web artboard: they open today's generic pages under the Gallery header.
- Not as designed, as on the phone: the hours (Q-013), room shapes and services (G-045), the audience (G-046), the
  material and period (G-047).
- Checked: `vue-tsc -b` clean; the new harness `test-results/fit/gallery-web.html` on the WEB card: every page, the
  links, plan zoom, room and exhibit card, collection search, the player, the guide, Routes, English; the phone
  plan, collection and exhibit rerun unchanged. Not checked signed in.

## D-156 (2026-12-16) — The Languages tab shows a translation overview, not an editor

- Type: implementation (owner design: the App settings → Languages screenshot; "if the user wants to change
  something, they should navigate to the corresponding pages via this page")
- Supersedes: the side-by-side editor of D-021 and D-137 on this tab.
- Decision: `components/translations/TranslationWorkspace.vue` is read only: a source → target language picker and
  title search; state tiles (All items, Missing, Partial, Translated) counting the target language; kind chips with
  counts; a table of Resource, Type, Status, the default language's filled fields (n of m with a bar), the target
  language's state badge, and Open, which goes to the item's own editor. The tiles count within the chosen kind, the
  chips within the chosen state. The table scrolls inside its box and takes the rest of the window height.
- Lost with the editor, not yet elsewhere: "Translate with MuseMind" and marking AI output reviewed (D-026, D-027),
  the "Unreviewed AI output" filter, "Next missing", and editing Route stop and Guide block texts and media texts by
  language outside their editors. `platform/ai.ts` and the per-language `platform/translations.ts` calls stay.
- Checked: `vue-tsc -b`. Not checked signed in.

## D-157 (2026-12-18) — Create a Project: how visitors explore it, then how the app looks

- Type: implementation (owner design: four screenshots of "Create a Project · Step 2 of 3", the cards and their
  "See examples" dialogs; "I want the bar to look like this at the top of all the tabs")
- Supersedes: in part D-124 (Template and style on one step; surface chips and "Not included" on the Template cards;
  the full Home Page on each style card) and the languages and surfaces step of D-071.
- Decision: step 2 holds the Template choice only, titled "How will visitors explore it?". The three Templates are
  offered as Museum or site, Open area and Area with sites (`components/create-project/templateGuide.ts`, keyed by the
  Template key's family; an unknown Template shows its own name and description). Each card is one radio with an
  icon, a description, what sets it apart, "Also:", the Categories it starts with (from `GET /templates`), and "See
  examples", which opens an `AppDialog` (new optional `eyebrow` and `closeButton`) with four kinds of place and
  "Choose …". The foot reads "Selected: …", with Back beside Continue on the right on every step. The head of every
  step is the design's: a dark "Create a Project · Step n of 3" and three slim segments.
- Step 3 (owner design: "How should the app look?", the last screen) is the style only: filter chips and compact style
  cards (a swatch, the name, what it is best for) on the left; on the right a preview of the Home Page in the chosen
  style (`StylePreviewDevice.vue`) on the surfaces the Template runs on (Mobile, Web, Kiosk tabs), with search when
  the Template has it and the language button when the Project has more than one language. The foot reads "Style: …"
  and the action is "Create project", which initializes. `StyleHomePreview.vue` is removed.
- Languages and surfaces are no longer chosen here: initialization sends the Template's proposed languages and its
  surfaces (or those a resumed Project already has); both change later in App settings.
- Not as designed: Area with sites shows no "Starts with the Categories" line, because the multi-region Template
  ships no Categories (the design lists Highlights, Viewpoints, Easy walks).
- Checked: `vue-tsc -b` clean; `e2e/create-project.spec.ts` updated, not run. Not checked signed in.
