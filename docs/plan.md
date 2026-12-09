# Plan: Event Discovery

Timebox about 2h (plus analytics). Each task is a vertical slice: one commit, `npm run check` green, diff reviewed by the user.

## Agreed decisions

| Topic | Decision |
|---|---|
| Status | Date wins over server status. Server `cancelled` is kept. `live` = started < 2h ago. |
| Time display | Event city's time zone (static map of the 14 cities), device zone as fallback |
| Default view | Upcoming + live, soonest first, all cities |
| Validation | zod at the API boundary. Invalid records dropped, never crash the list |
| Search | Our own normaliser (case + accents) and small-typo tolerance. No fuse.js |
| Analytics | In scope: typed catalog, typed tracked components, impression dedupe, 20s batched queue, mock transport. UUIDs via `expo-crypto`. Dev mode is a next step |
| Navigation | Stack (list → detail). The template's tabs were removed: one feature doesn't need a tab bar |

## API data facts (profiled 2026-12-09, 1,200 records)

Dirty by design: un-normalised types (`"DRINK"`, `" drink "`, `""`, `null`), 7 missing statuses, 30 status/date contradictions,
no `live` status at all, 3 null dates, 4 missing zones / 2 missing cities, 3 null `booked`, 7 over-booked or zero-capacity, one duplicate id (`evt_219`).
14 cities, 40 zones, accented names (São Paulo, Zürich, Kraków, Málaga...).

## Parallel execution

| Session | Order | Owns |
|---|---|---|
| Main | 1 → 2 → 4 → 5a → 5b → 6 | everything except the worktree paths |
| Worktree | 3a → 3b (starts after Task 1 is committed) | `src/features/events/logic/**`, `src/analytics/core/**` |

5a needs 3a merged. 5b needs 3b merged. Task 4 is independent of the worktree.

Review gates (run by the user): `/pr-context` after Task 1 · `/code-review medium` after Task 2 · `/pr-council` before Task 6.

---

## Task 1: Foundation
- [x] **Goal:** clean Expo app with tooling, rules and the domain contract, so both sessions can start.
- **Scope:** strip the template demo, `src/` layout, Stack navigation, `.nvmrc` (Node 22), scripts `typecheck`/`lint`/`test`/`check`,
  ESLint (expo config), jest-expo + RNTL, `CLAUDE.md`, this plan, `src/features/events/types.ts`.
- **Done when:** `npm run check` is green. The app boots to an "Events" placeholder. `types.ts` exports `DiningEvent`, `EventQuery`, `EventStatus`, `DEFAULT_QUERY`, `StatusCounts`.
- **Tests:** smoke render of `EventsScreen` (proves the test toolchain works).

## Task 2: Data layer and list (main)
- [x] **Goal:** real events on screen, fast, with every state handled.
- **Scope:** `npx expo install @tanstack/react-query @shopify/flash-list zod`.
  `api/schema.ts` (zod, raw shape), `api/parseEvents.ts` (raw → `DiningEvent[]`: drop invalid, dedupe, normalise type, clamp booked, resolve city time zone),
  `api/fetchEvents.ts`, `QueryClientProvider` in the root layout, `hooks/useEvents.ts`.
  `EventsScreen` with FlashList and a basic `EventCard` (type, date, zone · city, booked/capacity bar). Loading, error + retry, empty, pull-to-refresh.
  Until 3a lands, the screen shows the parsed list in API order with no filtering. 5a adds default sort and filters.
- **Done when:** the simulator shows about 1,190 events, scrolls smoothly, pull-to-refresh refetches, and airplane mode shows the error state with a working retry.
- **Tests:** `parseEvents` table-driven over the real dirty cases above (each drop/normalise rule, dedupe, clamp, missing status).
  Screen integration with mocked `fetch`: loading → list, error → retry → list.

## Task 3a: Discovery logic (worktree, pure)
- [x] **Goal:** all list maths as pure, tested functions.
- **Scope (only `src/features/events/logic/**`):**
  - `status.ts`: `getStatus(event, now): EventStatus`
  - `normalize.ts`: `normalizeText(s)`: lowercase, NFD + strip diacritics, collapse whitespace
  - `search.ts`: `matchesSearch(event, query)`: every query token must match a token of type/zone/city/country by prefix,
    or within edit distance 1 for tokens ≥ 4 chars (2 for ≥ 8)
  - `filter.ts`: `applyQuery(events, query, now)`: search + cities + types + statuses + onlyAvailable (unknown availability is excluded when on)
  - `sort.ts`: `date`: upcoming/live ascending, then past descending. `spotsLeft`: most first. `popularity`: fill ratio, highest first. Stable ties by `startsAt` then `id`
  - `stats.ts`: `countByStatus(events, now): StatusCounts`
  - `availability.ts`: `getAvailability(event)` → `{ spotsLeft, fillRatio, label: 'available' | 'almostFull' | 'full' | 'unknown' }` (almostFull at ≥ 80% or ≤ 3 spots)
  - `format.ts`: `formatEventDate(startsAt, timeZone, locale)` with `Intl.DateTimeFormat`
- **Done when:** every function is exported from `logic/index.ts`, with no React/RN imports and no `Date.now()`.
- **Tests:** unit tests per file. Must cover "sao paulo" → São Paulo, "ZURICH" → Zürich, "dinr" → dinner, live boundary (start, +1h59, +2h), cancelled stays cancelled, past-but-"upcoming" from the server becomes past, sort stability.

## Task 3b: Analytics core (worktree, pure)
- [x] **Goal:** a typed, testable analytics pipeline with no UI.
- **Scope (only `src/analytics/core/**`):**
  - `catalog.ts`: `as const` catalog of names → kind (`impression` | `click` | `view`) and required props. Initial events:
    `TML_event_list_view`, `TML_event_card_impression`, `TML_event_card_click`, `TML_event_detail_view`, `TML_event_share_click`,
    `TML_search_submit`, `TML_filter_apply`, `TML_sort_change`, `TML_status_chip_click`, `TML_event_list_refresh`
  - `types.ts`: `AnalyticsEnvelope<N>` = `{ id, name, kind, elementId, relatedEventId: string | null, timestamp, props }`. Helper types `ClickEventName`, `ImpressionEventName`
  - `serializer.ts`: `Serializer` interface + `jsonSerializer` (MessagePack later)
  - `transport.ts`: `Transport` interface + `createMockTransport()` (records batches in memory; logs each batch to the console in `__DEV__`)
  - `queue.ts`: `createAnalyticsClient({ transport, serializer, generateId, now, flushIntervalMs = 20_000, maxQueue })`: `track`, `flush`, `start`/`stop`.
    Failed flushes re-queue with the oldest dropped above `maxQueue`
  - `impressions.ts`: `createImpressionDeduper()`: `shouldFire(name, eventId)` true once per key until `reset()`
  - `generateId` stays injected (core has no Expo imports). The app passes `expo-crypto` `randomUUID` (installed in Task 1, works in Expo Go). Tests use a deterministic generator.
- **Done when:** all of the above is exported from `core/index.ts`. Wrong props for a catalog name fail typecheck (proved by `@ts-expect-error` lines in tests).
- **Tests:** queue batching + 20s timer (jest fake timers), flush on demand, re-queue on transport failure, overflow drops oldest,
  envelope has UUID/timestamp/explicit `relatedEventId`, deduper, JSON round-trip.

## Task 4: Event detail, share, deep link (main)
- [x] **Goal:** tap an event, learn more, share it, and open a shared link.
- **Scope:** `src/app/event/[id].tsx` → `EventDetailScreen`. Reads from the `useEvents` cache (fetches the list on cold start: there is no single-event endpoint).
  Shows date/time in city time zone, location, capacity and status. Not-found state. Share via RN `Share` with `timeleftevents://event/<id>` + readable text.
- **Done when:** tapping a card opens the detail. `npx uri-scheme open timeleftevents://event/evt_1 --ios` opens the detail from a killed app. An unknown id shows not-found with a way back.
- **Tests:** detail screen integration: found, not found, share called with the expected message (mock `Share.share`).

## Task 5a: Discovery controls (main, after 3a)
- [x] **Goal:** search, filter, sort and status summary on the list.
- **Scope:** search bar (debounced, `useDeferredValue`), filter/sort sheet (city, type, onlyAvailable, sort), status chips header (counts from `countByStatus` over the current filters except status; tapping a chip toggles the status filter),
  availability badges on cards, result count, "clear filters" empty state. Query state in a `useEventQuery` hook.
- **Done when:** the default view is upcoming + live, soonest first. Typing "zurich" or "malaga" finds the accented cities. Chips and list always agree.
- **Tests:** screen integration: type a search → list narrows, tap a status chip → list and counts update, no results → clear filters restores the list.

## Task 5b: Analytics wiring (main, after 3b)
- [x] **Goal:** measure whether the feature works: every key interaction produces a typed event.
- **Scope:** `src/analytics/react/`: `AnalyticsProvider` (client lifecycle, flush on `AppState` background), `useTrack`,
  `TrackedPressable` (required `analytics: { name: ClickEventName; elementId; relatedEventId }`), `useImpressionTracking` for FlashList `onViewableItemsChanged`
  (≥ 50% visible, ≥ 500ms). `EventCard` requires an `impressionName` prop. Wire all catalog events. Batched flush every 20s to the mock transport, using `expo-crypto` `randomUUID` for ids.
- **Done when:** scrolling logs one impression per card, taps log clicks with the right ids, and a batch is "sent" every 20s (visible in the Metro console).
- **Tests:** `TrackedPressable` tracks on press. The impression hook fires once per card across repeated viewability callbacks. The provider flushes when the app goes to background.

## Task 5c: Similar events for full events (extra, requested during 5a review)
- [x] **Goal:** a full event points people to ones they can still join instead of a dead end.
- **Scope:** `logic/similar.ts`: `findSimilarEvents(events, { type, cityId, excludeId }, now)`: same type and city, upcoming, not full
  (unknown availability kept), soonest first. Detail of a full event: "This one is full · N other dinners in Madrid · Next: …" card above
  a secondary Share. New route `src/app/similar.tsx` → `SimilarEventsScreen` (`/similar?type=&cityId=&exclude=`, works as a link):
  type/city/"Spots left" labels, count line, event cards, empty state with "Browse events".
- **Done when:** a full event with alternatives shows the card and opens the list; with none, only Share shows.
- **Tests:** similarity rules (table), suggestion card count and next, list order, card → detail, empty list.

## Task 5d: Separate sort menu and filter sheet (extra, requested after 5c)
- [x] **Goal:** Sort and Filters each open their own control instead of the same sheet.
- **Scope:** `SortMenu`: on iOS a native SwiftUI menu (`@expo/ui` `Menu` + inline `Picker`: "Sort events", checkmark, icons); on Android/web
  a popover under the button with the same look. The pick applies at once and tracks `TML_sort_change` (`sort_menu`). `FilterSheet` becomes a
  short bottom sheet over a dimmed list: Type chips, "Only with spots left", "Show N events"; no sort section. `SheetQuery` drops `sort`, `useEventQuery` gains `setSort`.
- **Done when:** in Expo Go on iOS, tapping Sort opens the system menu and re-sorts the list; Filters opens the sheet without sort.
- **Tests:** screen integration: the sheet has no sort options, a sort pick reorders the list and tracks once (re-picking the current sort does not). Popover unit test.

## Task 6: README (main, after `/pr-council`)
- [ ] **Goal:** a reviewer can run it and understand our thinking.
- **Scope:** how to run (Node 22, `nvm use`, Expo Go), decisions and trade-offs (table above), brief ambiguities (see below), testing approach and what is next, AI workflow note and link to the exported conversation.
  Deep links for every reviewer: iOS simulator (`xcrun simctl openurl booted …`), Android emulator (`adb shell am start -W -a android.intent.action.VIEW -d …`),
  and a physical device (Expo Go uses `exp://<LAN IP>:8081/--/event/<id>`, not `timeleftevents://`, which needs a dev build). Include the tabs → Stack decision.
- **Done when:** a fresh clone, then `npm i` and `npm start`, works by following the README alone.

---

## Ambiguities to list in the README
- No `live` status or event duration in the API. We assume 2h.
- Server status contradicts dates (30 records). Which source is true?
- Time zone for display (city vs device). No time zone in the payload.
- Do stats follow the filters? We chose: yes, except the status filter itself.
- No single-event endpoint, so deep links need the whole list.
- Sharing needs a real domain for universal links / web fallback.
- What "popular" means (fill ratio vs absolute bookings).
- Example type `"Coffee"` does not appear. Real types: dinner, run, drink (+ rare brunch).

## Next steps (not in this timebox)
Universal links + web share page · booking flow · offline persistence of the query cache · server-side pagination/search + detail endpoint ·
real analytics transport + MessagePack · hidden analytics dev mode (10 taps on header → live event overlay + event log screen) · geolocation default city · i18n · Maestro E2E · full accessibility audit.

**Payload size.** The API sends everything in one 427 KB file. That is fine for now. If it grows past a few MB, we need pagination and filtering on the server.
I'd also track payload size so we see it coming. No guard was built: at 427 KB it is not a real problem yet.
