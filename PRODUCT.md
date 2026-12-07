# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Staff of cultural heritage organizations (museums, sites, heritage bodies) who are members of a UNICHE
Catalogue Project. All members have full authoring rights; they differ by job, not permission
(`../uniche_iguide_specs/12-cms-experience.md` section 2):

- **Content editor**: curator or communications officer creating Places, Points of Interest, Routes,
  Guides, Pages and Events, uploading media and deciding what is live. Works daily during a production
  phase, then occasionally. Needs fast entry, reliable preview, and safety when editing live content.
- **Translator**: often external, works in one or two languages across a whole Project, rarely touches
  structure. Needs a per-language view of what is untranslated, side by side with the default language.
- **Project manager**: creates and configures Projects, picks Template and surfaces, activates or
  suspends the visitor app, requests Deployment Packages, reads readiness, statistics and the audit log.
  Short sessions.
- **Kiosk operator**: installs and maintains the kiosk build on site and adjusts kiosk settings. Needs
  surface configuration and package download without navigating content.

## Product Purpose

The iGuide CMS is the only authoring surface of iGuide, one tool in the UNICHE platform. Organizations use
it to author content and configure a location-aware visitor Application, preview it, launch it, and
download Deployment Packages for web, mobile and kiosk surfaces. Success: an organization goes from an
empty Project to a live, accessible visitor app without outside help, and can safely keep live content
up to date.

## Positioning

Part of the UNICHE family of authoring tools: identity, organizations and Projects come from the shared
UNICHE platform, and one Project produces one multi-surface visitor Application (web PWA, mobile app,
kiosk) from the same content.

## Operating Context

- Authors sign in through the UNICHE identity provider (Keycloak) and pick a Project from the Catalogue.
- Workspace areas: Dashboard, Content (Places, POIs, Routes, Guides, Events, Categories, Maps & Floor
  plans), Media, Visitor app (Overview, Pages, Navigation, App settings, Translations, Preview, Launch),
  Project (Audit log).
- Editing live (`ACTIVE`) content writes a Working Copy that must be applied before visitors see it.
- Readiness from the backend lists what still blocks activation, per resource and language.
- The Dashboard answers "what do I do now", not "what is everything".

## Capabilities and Constraints

- Vue 3 single-page app consuming the backend's OpenAPI contract through a generated client.
- The specification package (`../uniche_iguide_specs/`) is authoritative and read-only; `AGENTS.md` in
  this repository governs how work is done here.
- CMS interface language: English only. Visitor content is multilingual; the CMS manages translations.
- Disabled capabilities are shown greyed with the reason, never hidden.
- Differentiated roles are an open decision; today every member can do everything.

## Brand Commitments

- The CMS must read as part of the UNICHE platform. The current primary color is UNICHE purple
  (`#4c1d8b`, `src/style.css`). Fuller UNICHE brand guidelines are not yet recorded here.

## Evidence on Hand

- Full product specification in `../uniche_iguide_specs/` (domain, CMS experience, visitor experience,
  accessibility).
- A clickable prototype (`../uniche_iguide_specs/iGuide CMS.html`) informed the 2026-10-01 layout revision.
- No customer testimonials, usage figures or case studies are on hand; do not invent them.

## Product Principles

1. Tell authors what to do next and why something is blocked, in one plain sentence.
2. Make editing live content safe: changes are visible as pending until deliberately applied.
3. Serve each job directly: translators, managers and kiosk operators should not have to wade through
   content structure to do their part.
4. Accessibility is part of completeness, for the CMS and for what it produces.

## Accessibility & Inclusion

WCAG 2.1 AA for every CMS screen (EN 301 549 / European Accessibility Act): fully keyboard operable,
screen-reader readable, usable at 200% text scaling. Authors with disabilities are users, not an edge
case. Target-size and dragging rules already follow WCAG 2.2 where they cost nothing
(`../uniche_iguide_specs/14-accessibility-and-content-guidelines.md`).
