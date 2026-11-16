# HAMLA Sfax Discovery Implementation Plan

> **For agentic workers:** Use the native execution approach in this Codex session. Preserve all existing worktree changes.

**Goal:** Make Sfax discovery useful in under ten seconds with trustworthy structured place information, intent shortcuts, and district filters.

**Architecture:** Extend the existing Activity API and Mongoose schema compatibly, then map explicit API fields into the existing Web UI types. Partner edits write structured values; public filters only match those values and never infer unsupported amenities.

**Tech Stack:** Express, Mongoose, React, TypeScript, Vite, existing CSS and i18n files.

**Spec:** `docs/superpowers/specs/2026-11-16-hamla-mvp-design.md` (approved 2026-11-16).

## Global Constraints

- Web/PWA and shared API are in scope; preserve existing mobile API compatibility.
- Public browse, search and map do not require login.
- Unknown attributes remain unknown; never present invented offers, status, ratings, or amenities as real.
- Keep legacy `price`, `locationName`, `amenities`, and `isOpenNow` readable during migration.
- Preserve unrelated local changes; inspect diffs before editing dirty files.
- No payment, internal messaging, or out-of-scope refactor.
- Automated tests/builds are not included in this plan because the user has not requested testing or verification.

## Review Focus

1. A missing parking/Wi-Fi value must not match a positive filter.
2. Legacy records without a district or structured price must remain discoverable and show an honest unknown state.
3. Intent filters must combine with search, category, city and pagination without widening results silently.
4. Day/overnight opening schedules must use `Africa/Tunis` and unknown schedules must display “À confirmer”.
5. Arabic/RTL labels and narrow screens must retain all filter actions.

---

### Task 1: Add compatible structured place fields and query filters

**Files:**
- Modify: `backend/models/Activity.js`
- Modify: `backend/controllers/activity.controller.js`
- Modify: `backend/services/activity.service.js`
- Modify: `backend/services/geo/tunisiaGeoRegistry.js`
- Modify: `backend/routes/activity.routes.js` only if the existing list contract needs a new query parser
- Modify: `landing/src/services/activityApi.ts`
- Modify: `landing/src/data/demoActivities.ts`

**Interfaces:**
- API list query accepts `district`, `intent`, `parking`, `wifi` and existing `city`, `category`, `type`, `search`, pagination.
- Activity response exposes `district`, `priceMin`, `priceMax`, `priceUnit`, `parkingAccess`, `wifiQuality`, `powerOutlets`, `noiseLevel`, `familyFriendly`, `kidsArea`, `smokeFree`, `sportsBroadcast`, `liveMusic`, `sportTypes`, `instagram`, and `tiktok` when known.
- District values are normalized slugs for the nine approved Sfax areas; old `locationName` remains searchable.

- [ ] Extend the Activity schema with optional typed fields and validation; do not assign real-looking defaults to unknown legacy data.
- [ ] Add/normalize the Sfax district registry, including aliases in Arabic, French and transliteration.
- [ ] Extend list query construction and the service filter so each requested attribute is an AND condition and intent matching uses only explicit structured values.
- [ ] Update the API mapper and `DemoActivity` type, preserving the legacy price fallback only as a single-price display.
- [ ] Review the diff to confirm old fields and unrelated local edits remain intact.
- [ ] Document the new fields and legacy fallback in `docs/`.

### Task 2: Capture reliable partner data

**Files:**
- Modify: `landing/src/services/partnerService.ts`
- Modify: `landing/src/components/partner/PartnerEditorDialog.tsx`
- Modify: `landing/src/views/PartnerDashboardView.tsx`
- Modify: `landing/src/locales/{fr,en,ar}.json`
- Modify: `landing/src/styles/partner-dashboard.css`

**Interfaces:**
- `PartnerActivityInput` writes the structured fields from Task 1.
- Existing free-form `amenities` remains readable but is not treated as verified structured data.

- [ ] Add explicit partner controls for district, price range/unit, parking, Wi-Fi, outlets, noise, family suitability, sports broadcast, live music, sports and social links.
- [ ] Make unknown/unspecified a valid state; do not silently submit checkboxes as true.
- [ ] Add localized helper text and validation for min/max prices and approved district choices.
- [ ] Show the saved structured values on the partner card without exposing internal field names.
- [ ] Document partner data entry and unknown-value behavior.

### Task 3: Add quick intent and district discovery UI

**Files:**
- Modify: `landing/src/components/sections/ActivityExplorer.tsx`
- Modify: `landing/src/styles/activity-explorer.css`
- Modify: `landing/src/locales/{fr,en,ar}.json`
- Modify: `landing/src/components/activity-detail/ActivityBookingSidebar.tsx`
- Modify: `landing/src/components/activity-detail/ActivityDetailHero.tsx` only if needed to show verified status

**Interfaces:**
- The quick filters use the API query contract from Task 1.
- Intent keys are stable slugs: `study_work`, `match_tonight`, `family`, `nightlife`, `sports_activities`.

- [ ] Add one-gesture intent chips and the Sfax district selector, keeping existing category, city and text search controls.
- [ ] Keep URL search parameters synchronized for intent and district and clear them through the existing reset action.
- [ ] Show an honest empty state if records do not contain the selected structured attribute.
- [ ] Display price range/unit, parking, Wi-Fi, Instagram and TikTok only when values exist; keep Maps, call and WhatsApp actions.
- [ ] Add French, English and Arabic/RTL labels and responsive styles.
- [ ] Document the discovery behavior and data-quality limitation for incomplete legacy records.

## Handoff

No commit, merge, push, automated test, or build is part of this lot. Report the modified files and any behavior that remains unverified.
