# HAMLA Partner Analytics and Loyalty Implementation Plan

> **For agentic workers:** Use the native execution approach in this Codex session. Preserve all existing worktree changes.

**Goal:** Give partners clear ROI metrics and Pro/Premium loyalty tools while rewarding genuine visits and preventing duplicate claims.

**Architecture:** Extend existing interaction tracking with owner-scoped partner analytics. Store partner program settings on Activity and append immutable user stamps/reward records in dedicated collections; scan URLs contain opaque server-validated venue tokens.

**Tech Stack:** Express, Mongoose, React, TypeScript, Vite, Expo React Native, existing auth, i18n and QR tooling (reuse an installed library or add one minimal generator if none exists).

**Spec:** `docs/superpowers/specs/2026-11-16-hamla-mvp-design.md` (approved 2026-11-16).

## Global Constraints

- Only Pro/Premium partners can activate loyalty; the backend enforces tier and ownership.
- The partner controls enable/disable and configures a reward threshold (default six stamps) and gift description.
- Logged-in users gain at most one stamp per venue per 24 hours; existing stamps and unlocked rewards remain when the partner disables the program.
- A reward can be redeemed once by the owning partner. No card payment or user-partner chat.
- Partner stats are scoped to owned activities; public users never receive aggregate user identities.
- Preserve existing worktree changes. No commit, merge, push, automated test or build is included because testing/verification was not requested.

## Review Focus

1. A crafted QR token, disabled program, Standard partner, or non-owner request must never award stamps.
2. Concurrent scans cannot award two stamps inside the 24-hour limit or unlock duplicate rewards.
3. A partner can redeem only a reward from their own venue and cannot redeem it twice.
4. Old approved text reviews remain readable while new text comments are not accepted; quick feedback is fixed-choice only.
5. Existing interaction counters and mobile clients remain compatible with the expanded analytics response.

---

### Task 1: Expose scoped analytics and instrument real actions

**Files:**
- Modify: `backend/services/activity-interaction.service.js`
- Modify: `backend/services/activity-stats-aggregator.service.js`
- Modify: `backend/controllers/activity.controller.js`
- Modify: `backend/routes/activity.routes.js`
- Modify: `backend/services/activity-partner.service.js`
- Modify: `landing/src/services/activityApi.ts`
- Modify: `landing/src/views/ActivityDetailView.tsx`
- Modify: `landing/src/components/activity-detail/ActivityBookingSidebar.tsx`
- Modify: `landing/src/services/partnerService.ts`
- Modify: `landing/src/views/PartnerDashboardView.tsx`

**Interfaces:**
- Partner stats response returns 30-day views, Maps, WhatsApp, phone, loyalty stamps and redeemed rewards for owned activity IDs only.
- Existing `POST /api/activities/:id/track` event names remain backward-compatible.

- [ ] Instrument the actual Maps/WhatsApp/phone actions in Web and preserve view tracking.
- [ ] Aggregate rolling 30-day action counters without returning user-level records.
- [ ] Add an authenticated partner stats endpoint with owner-scoped aggregation.
- [ ] Display per-place and total partner metrics with a clear 30-day label.
- [ ] Document the event names, deduplication and stat windows.

### Task 2: Add Pro/Premium QR loyalty ledger

**Files:**
- Modify: `backend/models/Activity.js`
- Create: `backend/models/LoyaltyStamp.js`
- Create: `backend/models/LoyaltyReward.js`
- Create: `backend/services/activity-loyalty.service.js`
- Modify: `backend/controllers/activity.controller.js` or create a dedicated loyalty controller
- Modify: `backend/routes/activity.routes.js` or create `backend/routes/loyalty.routes.js`
- Modify: `backend/app.js` if a new router is introduced
- Modify: `landing/src/services/partnerService.ts`
- Create: `landing/src/services/loyaltyService.ts`
- Modify: `landing/src/components/partner/PartnerEditorDialog.tsx` or a focused loyalty panel
- Modify: `landing/src/views/PartnerDashboardView.tsx`
- Create: `landing/src/views/LoyaltyScanView.tsx`
- Create: `landing/src/views/LoyaltyPassesView.tsx`
- Modify: `landing/src/routes/AppRoutes.tsx`
- Modify: `landing/src/locales/{fr,en,ar}.json`
- Modify: `landing/src/styles/partner-dashboard.css` and a focused loyalty stylesheet

**Interfaces:**
- `PATCH /api/activities/partner/:id/loyalty` enables/disables the program and updates `stampGoal` and `rewardDescription`.
- `POST /api/loyalty/scan/:token` requires authentication and returns awarded/current stamps plus any newly unlocked reward.
- `GET /api/loyalty/me` lists the user's venue-specific stamps/rewards.
- `POST /api/activities/partner/:id/loyalty/rewards/:rewardId/redeem` confirms redemption for an owned venue.

- [ ] Enforce Pro/Premium tier and ownership on program setup/toggle; Standard accounts receive a clear unavailable state.
- [ ] Generate/store a cryptographically random opaque QR token per venue and expose only the QR URL needed for printing.
- [ ] Atomically enforce one stamp per user/venue/24h and unlock one reward per completed threshold.
- [ ] Preserve earned stamps and unlocked rewards after disable; block new scans while disabled.
- [ ] Generate a human-readable QR for the partner and a deep-linked scan page for the customer.
- [ ] Add user pass history and partner one-time reward redemption.
- [ ] Document token handling, duplicate limits, tier rules and reward lifecycle.

### Task 3: Add fixed-choice visit feedback and timed Boost requests

**Files:**
- Modify: `backend/models/Review.js` and/or create `backend/models/VenueFeedback.js`
- Modify: `backend/services/activity-review.service.js`
- Modify: `backend/controllers/activity.controller.js`
- Modify: `backend/routes/activity.routes.js`
- Modify: `landing/src/components/activity-detail/ActivityReviewsSection.tsx`
- Modify: `landing/src/services/activityApi.ts`
- Modify: `activitytn/src/screens/ActivityDetailsScreen.tsx` and its existing feedback UI
- Modify: `backend/models/Activity.js`
- Modify: `backend/services/admin.service.js`
- Modify: `backend/controllers/admin.controller.js`
- Modify: `backend/routes/admin.routes.js`
- Modify: `landing/src/components/admin/AdminActivitiesTab.tsx`
- Modify: `landing/src/services/adminService.ts`
- Modify: `landing/src/services/partnerService.ts`
- Modify: `landing/src/views/PartnerDashboardView.tsx`
- Modify: `landing/src/routes/AppRoutes.tsx`
- Modify: `landing/src/locales/{fr,en,ar}.json` and `activitytn/src/locales/{fr,en,ar}.json`

**Interfaces:**
- Fixed feedback keys: `vibe`, `wifi`, `value`; one user/place/key every 30 days, available after a successful venue QR visit.
- Partner Boost request duration is `48h` or `168h`; admin approval sets a finite `featuredUntil` and the listing automatically stops sorting as boosted after expiry.

- [ ] Replace new free-text review submission with fixed-choice feedback; keep already published text reviews read-only and reject new comment creation at the API.
- [ ] Require a recently recorded venue QR visit before accepting fixed feedback.
- [ ] Add partner Boost request controls for 48 hours/7 days and admin approve/reject actions.
- [ ] Sort active approved Boosts ahead of regular listings only while `featuredUntil > now`; preserve the existing admin moderation controls.
- [ ] Localize Web and mobile feedback copy and partner/admin Boost states.
- [ ] Document feedback frequency, eligibility, Boost approval and expiry.

## Handoff

No commit, merge, push, automated test, or build is part of this lot. Report the modified files and any behavior that remains unverified.
