# HAMLA Agenda and Live Status Implementation Plan

> **For agentic workers:** Use the native execution approach in this Codex session. Preserve all existing worktree changes.

**Goal:** Show only real, dated Sfax events and trustworthy opening status, with fast partner updates.

**Architecture:** Keep event data embedded in the existing Activity records and add a dedicated agenda query over approved activities. Compute regular opening state from normalized weekly hours in `Africa/Tunis`, with a six-hour partner override.

**Tech Stack:** Express, Mongoose, React Router, React, TypeScript, Vite, existing i18n and CSS.

**Spec:** `docs/superpowers/specs/2026-11-16-hamla-mvp-design.md` (approved 2026-11-16).

## Global Constraints

- The Web/PWA and shared API are in scope; keep mobile clients compatible.
- Agenda window: Friday 17:00 through Sunday 23:59, Tunis time.
- Events require valid ISO dates; missing/invalid dates never become “today” or “this weekend”.
- Only approved activities can publish events; partners may publish their event directly when their place is approved.
- Unknown opening state displays “À confirmer”; manual partner/admin state expires after six hours.
- Remove fabricated event and promotion fallbacks.
- Preserve unrelated local changes; no commit, merge or push.
- Automated tests/builds are not included because the user has not requested testing or verification.

## Review Focus

1. Events at unapproved venues and events with invalid/past dates must not appear as upcoming.
2. Weekend boundaries must follow `Africa/Tunis`, including year/month transitions.
3. Overnight hours and closed weekdays must calculate correctly; absent schedules stay unknown.
4. A temporary status override must expire and then return to schedule-derived status.
5. Empty API results must show a truthful empty state, never generated event/promo cards.

---

### Task 1: Normalize hours, status and event dates

**Files:**
- Modify: `backend/models/Activity.js`
- Create: `backend/services/activity-opening-hours.service.js`
- Modify: `backend/services/activity-partner.service.js`
- Modify: `backend/controllers/activity.controller.js`
- Modify: `backend/routes/activity.routes.js`
- Modify: `landing/src/services/partnerService.ts`
- Modify: `landing/src/components/partner/PartnerEditorDialog.tsx`

**Interfaces:**
- `getActivityOpeningStatus(activity, now = new Date())` returns `{ status: 'open'|'closed'|'unknown', source: 'override'|'schedule'|'unknown', updatedAt?: string }`.
- Partner status update accepts only `open` or `closed`; backend sets the timestamp and six-hour expiry.
- Event writes require a valid ISO date, time, title and TND price state; missing price is represented as unknown, not zero/free.

- [ ] Add a normalized weekly schedule and temporary partner status fields while retaining legacy hours for read compatibility.
- [ ] Implement timezone-aware schedule calculation, including overnight intervals and closed days.
- [ ] Add owner-scoped status update route and ensure admins may update any activity.
- [ ] Validate event dates and price states at the service boundary; ensure creation checks activity ownership and approval state.
- [ ] Add a compact partner action to set open/closed and create a dated match/night event.
- [ ] Document status sources, expiry, date format and price behavior.

### Task 2: Add the live agenda page and remove demo fallbacks

**Files:**
- Create: `backend/services/activity-event.service.js`
- Create: `backend/controllers/activity-event.controller.js`
- Create: `backend/routes/event.routes.js`
- Modify: `backend/app.js` or the actual API router mount point
- Create: `landing/src/views/AgendaView.tsx`
- Create: `landing/src/services/eventApi.ts`
- Modify: `landing/src/routes/AppRoutes.tsx`
- Modify: `landing/src/components/sections/PartnerEventsRail.tsx`
- Modify: `landing/src/components/sections/PartnerPromosRail.tsx`
- Modify: `landing/src/components/layout/Navbar.tsx`
- Modify: `landing/src/locales/{fr,en,ar}.json`
- Modify: `landing/src/styles/` with a focused agenda stylesheet

**Interfaces:**
- `GET /api/events?period=today|weekend` returns only date-valid events belonging to approved activities, with activity identity, city/district, price state and event date/time.
- `GET /api/events` order is chronological; the weekend period uses Friday 17:00–Sunday 23:59 `Africa/Tunis`.

- [ ] Add the public event endpoint and chronological filtering.
- [ ] Create the agenda route with Today/Weekend selection, date labels, location, price and direct place details.
- [ ] Keep the homepage event rail but source it from real API records only.
- [ ] Remove fabricated promotion/event fallbacks and filter out expired promotions/events.
- [ ] Add localized loading, error and empty states.
- [ ] Document endpoint semantics and the weekend boundary.

## Handoff

No commit, merge, push, automated test, or build is part of this lot. Report the modified files and any behavior that remains unverified.
