# QUESTIONS

An entry is resolved only by a DECISIONS.md entry that names it; it is then marked `Resolved by D-NNN` and
stays. Kinds: `question`, `spec-change-request`. `09` items are cited, not copied.

## Blocking

None. Backend dependencies are tracked in PLAN.md and the backend's PLAN.md.

## Open

### Q-001 — Default sort of Categories

- Kind: spec-change-request
- Source: `12` §3 Content library sorts "by `sortOrder` for Places, Points of Interest, Routes, Guides, and
  Events, and by `updatedAt` elsewhere" (Categories by `updatedAt`, as the prototype's "Sorted by last
  update"); `06` §16 sorts "Places, Points of Interest, Routes, Guides, Events, Categories, and Pages" by
  `sortOrder asc`; `07` §14 lists Places, POIs, Routes, Guides, and Events only.
- Proposed text: one list in all three places. Recommendation: Categories by `sortOrder`, because the
  author's order is what the visitor filter shows (`03` §10), and `07` §14 aligned with `06` §16.
- Consequence: shapes the Categories list in C3 and the backend default sort in Milestone 4.
- Resolved by D-011 (2026-10-02): `sortOrder`; `12` §3 and `07` §14 aligned with `06` §16.

### Q-002 — Contrast of the gradient primary action

- Kind: question
- Source: prototype primary action (white uppercase text on a pink-to-cyan gradient); `14` §1 and WCAG 2.1
  AA 1.4.3 (4.5:1 for text of this size).
- Question: keep the gradient with a darker end stop or a text treatment that passes 4.5:1 over its
  lightest point, or use the solid purple pill for primary actions?
- Consequence: the colour of every primary action; the axe check in C0c fails a non-conformant gradient.
- Resolved by D-012 (2026-10-02).

### Q-003 — Production tiles and geocoding

- Kind: question
- Source: `09` §22; GAPS.md G-016.
- Consequence: the map editors of C3 and the "New map" search.
- Assumption taken: public services during development only.

### Q-004 — Staging and production origins for `iguide-web`

- Kind: question
- Source: backend QUESTIONS.md Q-011.
- Question: which CMS origins are registered as redirect URIs and web origins beyond
  `http://localhost:5173`, and is the `UNICHEidp` realm export updated?
- Consequence: deployment of the CMS (G-015); nothing blocks development.

### Q-005 — Media of a Place

- Kind: spec-change-request
- Source: to-do A33 (2026-10-27); owner choice: not now, record it.
- Question: `12` §3 Place lists no media, and the CMS's Place editor has none; but `11` lines 181-183 give every
  Resource its own `assets`, and the kiosk attract loop uses the hero images of featured Resources (`13`
  line 232), so a featured Place contributes nothing there. Should a Place take a hero image and a gallery
  (as Guides do), or should `13` say the attract loop skips Places?
- Consequence: none for now; a featured Place shows no image in the attract loop.

### Q-006 — The Place setting is not asked

- Kind: spec-change-request
- Source: owner request 2026-11-11; DECISIONS.md D-057. `12` §3 Place: "creation is a dialog that asks, in order,
  `INDOOR` or `OUTDOOR`, top-level or sub-place with its parent, and the name" and the editor's "Place setup" "shows
  the same three choices"; `03` §5: "`environment` is chosen when the Place is created".
- Proposed text: `12` §3 Place: creation asks top-level or sub-place with its parent, and the name; `environment`
  follows the type (`BUILDING`, `FLOOR`, `ROOM` are `INDOOR`, `OTHER` keeps its value, the others are `OUTDOOR`), a
  sub-place starts with its parent's; "Place setup" shows the level and the map or floor plan link. `03` §5:
  "`environment` is set from the Place's type".
- Consequence until resolved: the CMS departs from `12` §3 as D-057 records.

### Q-007 — Lint and format: oxlint and oxfmt, or ESLint and Prettier

- Kind: question
- Source: PLAN.md C0d plans ESLint and Prettier; D-067 moved the build to Vite+, which bundles oxlint and
  oxfmt (`vp lint`, `vp fmt`, `vp check`) and Vitest (`vp test`).
- Question: adopt oxlint and oxfmt through Vite+ for C0d, or keep ESLint and Prettier beside it?
- Consequence: shapes C0d. Either way, formatting is applied once to the whole repository in its own commit,
  so feature diffs stay readable.

### Q-008 — Project → Settings and the Project's short summary

- Kind: spec-change-request
- Source: owner request 2026-11-19; DECISIONS.md D-072. `12` §3 lists only "Audit log" under Project; `12` §2 gives
  renaming and deleting Projects to the project manager without saying where; `12` §4 step 1 asks only the name
  (and the organisation when there are several).
- Proposed text: `12` §3 Project workspace: "Project: Audit log, Settings". Settings holds the Project's name
  (written to the Catalogue), its short summary (`localDescription`, kept locally), the read-only slug, and
  deletion, the last two actions for managers only. `12` §4 step 1: "an optional short summary, saved with the
  Project once it exists". `03` or `07`: state a CMS limit for the summary (the CMS uses 300 characters, the backend
  allows 2000).
- Consequence until resolved: the CMS departs from `12` §3 and §4 as D-072 records.

### Q-009 — The Project slug is not editable

- Kind: spec-change-request
- Source: owner request 2026-11-19; DECISIONS.md D-073. `12` §4 step 1: "the slug follows the name until edited".
- Proposed text: `12` §4 step 1: "the slug is made from the name, in lowercase, shown under the name, and cannot be
  edited; a slug already used in the organisation is answered by asking for a different name".
- Also (D-075, D-076): every creation dialog with a slug (Places, Points of Interest, Routes, Guides, Events) makes
  it from the title, without a field. Proposed for `12` §3 Content library or Resource editors: "a new Resource's
  slug is made from its default-language title and is not asked".
- Consequence until resolved: the CMS departs from `12` as D-073, D-075, and D-076 record.

### Q-010 — "Directions" and "View details" on the visitor map

- Kind: spec-change-request
- Source: owner's visitor-map design, 2026-11-26; DECISIONS.md D-086. `13` §2 describes the map's bounds, visibility,
  and filter bar, but not a list beside the map nor what picking a pin offers.
- Proposed text for `13` §2, after the filter bar: "beside the map (under it on a narrow screen) a searchable list
  names what the map shows; picking an item there or its pin opens a card with its type, name, and Category, a
  'View details' action that opens its page, and a 'Directions' action that hands its coordinates to the device's
  maps application".
- Open: which directions service the runtime hands off to (the CMS preview links to OpenStreetMap directions, a
  prototyping choice like the tiles of `09` §22).
- Consequence until resolved: the CMS editor and preview show the design as D-086 records.

### Open decisions of `09` that shape CMS steps

| `09` | Shapes |
|---|---|
| §19 typography ownership | C1 Appearance tab, style presets |
| §20 region as a data dimension | C1 Template choice for the network Template |
| §27 Page component text localization | C4 page builder forms |
| §22 tiles and geocoding | C3 map editors (Q-003) |
| §25 floor plan labels | C3 floor plan editor |
| §2 asset processing | C2 upload limits, resumable upload |
| §1 package generation | C6 package screen |
| §16 AI gateway | MuseMind action in the translation workspace |
| §17 Portal integration | deep-link entry, platform theming |
| §28 surfaces of the first pilot | C1 surfaces, QR generation in C3 |

### Q-011 — Indoor content in the Point of Interest and Route editors, and indoor-only Projects

- Kind: spec-change-request
- Source: owner, 2026-12-02 ("once I choose to create a museum, all the information must relate to it"); DECISIONS.md
  D-104. `03` §5 gives a Place `INDOOR` or `OUTDOOR`, `03` §8 places Resources on Floor Plans with
  `FloorPlanPosition`, and `04` §6 makes `MAPS` and `FLOOR_PLANS` separate capabilities; but `12` §3 describes the
  Point of Interest editor only with "a map on which a click sets `latitude` and `longitude`" and the Route editor
  only with "a map above the stops".
- Proposed text for `12` §3:
  - Point of Interest: "when its Place, or a Place it sits in, is `INDOOR`, the Placement card shows that Place's
    Floor Plans, one per floor in `sortOrder`, instead of the map; a click places the Point of Interest on the chosen
    floor (`FloorPlanPosition`), and no `latitude` or `longitude` is asked";
  - Route: "an `INDOOR` Route draws its stops on the Floor Plans of their Place, one floor at a time with the floor
    switcher, joined in stop order; an `OUTDOOR` Route keeps the map";
  - Project: "a Project whose capabilities include `FLOOR_PLANS` but not `MAPS` offers no geographic map anywhere
    and only `INDOOR` Place types; one with both offers both, each Place choosing by its `environment`".
- Consequence until resolved: the CMS does the Point of Interest part as D-104 records; the Route and Project parts
  follow as slices.

### Q-012 — Spatial Areas: Places with their maps and floor plans

- Kind: spec-change-request
- Source: owner decision, 2026-12-02; DECISIONS.md D-113 to D-115. Supersedes the "Project" part of Q-011.
- Proposed text for `12` §3: the information architecture has **Spatial Areas** in place of "Places" and "Maps &
  Floor Plans"; an area is a Building, Floor, Room (`INDOOR`, with a Floor Plan) or Place (`OUTDOOR`, with a
  Geographic Map), chosen in its setup; floors are areas inside a building; the area's editor edits its floor plan
  or map in place, and one Save covers both; the Maps and Floor Plans editors remain only for ones attached to no
  area. `03` §5: the types offered to authors are these four (the others stay valid, shown as Place).
- Consequence until resolved: the CMS works as D-113 to D-115 record.

### Q-013 — Opening hours of an indoor Place

- Kind: spec-change-request
- Source: owner, 2026-12-14 ("add opening hours"), for the Gallery House home's "Ανοιχτά σήμερα 10:00–17:00"
  (owner design, DECISIONS.md D-149); GAPS.md G-044.
- Today the specs leave opening hours to Custom Entries (MOCKUP_PROMPTS D-06, "Structured content the core model
  does not cover, such as artists or opening hours"), which neither the backend nor the CMS has.
- Proposed text for `03` §5 (Place): an indoor Place (BUILDING) may carry **opening hours**: for each weekday,
  closed or one or more opening intervals (local time, in the Project's timezone), plus dated exceptions (closed,
  or other hours, with an optional note per language). The visitor app shows "Open today" with today's hours, or
  "Closed today", worked out from them. Structured rather than free text, so the app can tell open from closed.
- Consequence until resolved: the Gallery House home leaves the line out.
