# Event Discovery

An event discovery screen for Timeleft events. React Native, Expo SDK 58, Expo Router, TypeScript.
It runs in Expo Go: no dev build needed.

## How to run

You need Node 22.13 or newer (the version is in `.nvmrc`). Expo SDK 58 does not run on Node 20, and neither do the tests.

```bash
nvm use
npm install
npm start
```

Then open the app in Expo Go:

- **iOS:** scan the QR code with the Camera app, or press `i` to open the iOS simulator.
- **Android:** scan the QR code from the Expo Go app, or press `a` to open the Android emulator.

Other commands:

```bash
npm run typecheck   # tsc --noEmit
npm run lint        # expo lint
npm test            # jest
npm run check       # all three
```

### Testing deep links

The app's scheme is `timeleftevents://event/<id>`, but Expo Go only opens its own `exp://` links.
In Expo Go, use the Metro URL (the one printed under the QR code) followed by `/--/event/<id>`.
Keep `npm start` running.

| Where | Command |
|---|---|
| iOS simulator | `xcrun simctl openurl booted "exp://127.0.0.1:8081/--/event/evt_1"` |
| Android emulator | `adb shell am start -W -a android.intent.action.VIEW -d "exp://127.0.0.1:8081/--/event/evt_1" host.exp.exponent` |
| Physical device | open `exp://<LAN IP>:8081/--/event/evt_1` on the phone (e.g. send it to yourself), same Wi-Fi as the computer |

`127.0.0.1` works on the Android emulator because Expo sets up `adb reverse` for port 8081.
A physical device needs the computer's LAN IP.

Try an unknown id (`evt_nope`) to see the not-found state. Links shared from the app use the same `exp://` form
in Expo Go and `timeleftevents://` in a real build.

## What I built

- **Events list:** search, status chips with counts (upcoming, live, past, cancelled), city picker, filter sheet
  (type, only with spots left), sort menu (soonest, most spots, most popular), availability on each card.
  Loading, empty, no-results, error, offline and pull-to-refresh states.
- **Event detail:** date and time in the city's time zone, location, capacity, status and share.
  A full event suggests similar ones (same type and city, with spots left) instead of a dead end.
- **Similar events list:** a route that also works as a link.
- **Analytics:** a typed event catalog, tracked pressables, card impressions and a batched queue sending to a mocked transport.

The plan, decisions and task board are in `docs/plan.md`. The design notes are in `docs/design.md`.

## Decisions and trade-offs

**Data cleaning.** The API is dirty on purpose (profiled 1,200 records). Every record is validated with zod at the boundary,
and the raw shape never leaves `api/`. One bad record never breaks the list.
- Records without an id, a valid date, a zone or a city are dropped.
- Duplicate ids: the first *valid* record wins.
- `type` is trimmed and lowercased. Blank or null becomes `"other"`.
- `booked` that is null, negative or not an integer becomes "availability unknown". It is not treated as 0.
  Over-booked events are clamped to capacity.
- A blank zone name is repaired from another record with the same zone id.

**Status comes from the date.** The server status contradicts the date in 30 records, and there is no `live` status at all.
The date wins: `live` means it started less than 2 hours ago, then it is `past`. A server `cancelled` is kept,
because a date cannot tell us that.

**City time zone.** Times are shown in the event's city time zone, not the phone's. A dinner in Lisbon at 20:00 is at 20:00
for everyone looking at it. The payload has no time zone, so there is a static map of the 14 cities to IANA zones,
with the device zone as a fallback for an unknown city. Shared text names the city ("21:00 (Madrid time)").

**Navigation.** A Stack (list → detail). I removed the template's tabs: one feature does not need a tab bar.

**Offline and cache revalidation.** TanStack Query holds the list. Data is fresh for 60 seconds, and the list refetches
when the app comes back to the foreground and on reconnect.
- The CDN sends `max-age=3600`, so the phone's HTTP cache would answer from disk for an hour.
  The app sends `Cache-Control: max-age=0` so the cache revalidates every time (a cheap 304 when nothing changed).
- Network state comes from `expo-network`, because React Native has no `online` event.
- Offline with cached data: the list stays, with a banner showing when it was loaded. With no data: an error with retry.
- A broken payload (not JSON, not a list) is not retried and shows a different message from a network error.
- The cache lives in memory only. Persisting it to disk is a next step.

**FlashList, no pagination.** The whole list is one 427 KB file with no paging or search on the server.
About 1,190 valid events is little for FlashList, so search, filter and sort run on the device, memoised.
If the payload grows past a few MB, paging and search belong on the server.

**Detail reads from the list.** There is no single-event endpoint, so the detail and deep links read the list cache
(a cold deep link fetches the whole list first).

**Search.** Our own code, no library: ignores case and accents ("zurich" finds Zürich), matches by word prefix
and tolerates one typo in words of 4+ letters (two in words of 8+). It searches type, zone, city and country.

**Status counts follow the filters.** The chip counts use the current search, city and filters, except the status filter itself.
So the chips and the list always agree.

**Analytics.**
- Every event is declared in a typed catalog (`src/analytics/core/catalog.ts`), named `TML_<object>_<action>`.
  Wrong props for an event name fail typecheck.
- Every envelope has a UUID `id` (for server dedupe), `name`, `elementId`, `relatedEventId` (always set, `null` when none) and a timestamp.
- The types enforce it: a `TrackedPressable` does not compile without a click name and an element id, and an event card does not compile without an impression name.
- Impressions fire once per card per list session: at least 50% visible for 500ms, using FlashList viewability.
- The queue sends a batch every 20 seconds and when the app goes to the background. Failed batches are re-queued,
  and the oldest events are dropped above a limit. In dev, each batch is printed in the Metro console.
- JSON serializer behind a `Serializer` interface, so MessagePack can replace it later.
- The core (`src/analytics/core/`) is pure TypeScript: time and id generation are injected, so it is tested without React Native.
- Search events send the query length and result count, never the text.

**Expo Go limits.** I stayed in Expo Go so anyone can run it without a build.
- No custom scheme or universal links: shared links are `exp://` links that only work while Metro runs on the same network.
- In Expo Go 58, `Constants.executionEnvironment` reports `"bare"`, so `Linking.createURL` returns the build scheme. In Expo Go the `exp://` link is built by hand (`src/lib/deepLink.ts`).
- The sort menu is a native SwiftUI menu on iOS (`@expo/ui`, which ships in Expo Go). Android and web use a popover with the same look.
- No background tasks: the "flush on background" is best effort.

## Edge cases handled

- Invalid, duplicate and half-filled records in the API (see data cleaning).
- Unknown availability: shown as such, excluded by "only with spots left", sorted last by "most spots".
- Zero capacity and over-booked events.
- Events that the server calls upcoming but are in the past, and the reverse.
- Accented city names and typos in search.
- A status that changes while the screen is open (the clock ticks every minute).
- Offline with and without cached data, a failed refresh while online, a broken payload.
- Deep link to an unknown event id, and a similar-events link with bad params.
- No results: says why, and offers to clear the search or filters.
- Past and cancelled events cannot be shared. Full events share a "this one is full" text, not an invite.

## Testing

Tests run with `npm test` (jest-expo and React Native Testing Library).

- **Pure logic, thorough and table-driven:** `parseEvents` against the real dirty-data cases, status boundaries
  (start, +1h59, +2h), search (accents, typos), filters, sort stability, stats, availability, similar events, share text, date formats.
  This is where most of the bugs would be, and these tests are fast and stable.
- **Analytics core:** batching with the 20s timer (fake timers), flush, re-queue on failure, overflow, envelope shape,
  impression dedupe, JSON round-trip. `@ts-expect-error` lines prove that wrong props do not compile.
- **One integration test file per screen**, with `fetch` mocked (not our own modules): loading → data → interaction →
  empty, error and offline states, and the analytics each interaction sends.
- **App setup:** retry rules, network state mapping.

Not tested:
- The native SwiftUI sort menu (only the Android/web popover has a unit test).
- The system share sheet and deep links from a killed app (`Share.share` and routing are mocked or checked by hand).
- Real scrolling and viewability in FlashList: the impression tests drive the viewability callback directly.
- HTTP cache revalidation (the 304 path): checked by hand on the emulator, not in jest.

What I'd add next:
- Maestro E2E on a real build: launch, search, open a detail, share, deep link from a killed app.
- Visual checks in light and dark mode.
- An accessibility pass with VoiceOver and TalkBack.

## What I'd do next

- Universal links and a web page for shared events (needs a real domain).
- Booking flow, with the availability check on the server.
- Persist the query cache to disk, so the app opens with data offline.
- Server-side pagination and search, and a single-event endpoint for the detail.
- Real analytics transport and MessagePack.
- A hidden analytics dev mode: 10 taps on the header open a live event overlay and an event log screen.
- Default city from geolocation.
- i18n.
- Maestro E2E.
- A full accessibility audit.
- Track the payload size, so we see it coming before it gets too big.

## Questions from the brief

- **Event duration.** The API has no `live` status and no duration. I assumed 2 hours.
- **Which status is true?** The server status contradicts the date in 30 records. I trusted the date, except `cancelled`.
- **Which time zone?** The payload has none. I chose the city's time zone over the device's.
- **Do the stats follow the filters?** I chose yes, except the status filter itself.
- **What does "popular" mean?** I used fill ratio (booked / capacity), not the number of bookings.
- **Event types.** The brief's example `"Coffee"` does not appear. The real types are dinner, run, drink and a few brunch.
- **No single-event endpoint**, so a deep link loads the whole list.
- **Sharing** needs a real domain for universal links and a web fallback.
- **How fresh does availability need to be?** The CDN caches the list for an hour. The app revalidates on every fetch,
  but the CDN can still serve spots left that are up to an hour old.
- **Is there a booking cut-off?** The app shows an event as bookable until it starts. If bookings close earlier
  (e.g. 24h before), the list and the detail should show that.
- **The real availability check belongs on the server, at booking.** What the app shows is a hint from a cached list.
  The booking request must confirm a spot is still free.
- **Waitlist for full events?** A full event can be shared, but the text can only say it is full and point to other events.
  A waitlist would give a friend something to do with the link.

## AI workflow

- Tool: Claude Code (CLI), several sessions in parallel, plus one Claude Design chat for the visual spec. Full raw history in ai-history/.
- Models: Opus for everything. That's my normal setup at work: Opus for writing code, Fable for the hardest problems, Sonnet mainly for searching through data. For a short case, code quality mattered more than cost.
- Shared contract: CLAUDE.md (rules) and docs/plan.md (task board) written first, so every session started from the same rules and a fresh context could pick up any task.
- Sessions:
  - main: brief analysis, plan, data layer, list, fixes, merges
  - git worktree (task/logic): pure search/filter/sort and the analytics core, in parallel with the main session
  - git worktree (task/detail): detail screen, share, deep links
  - UI session: design pass, filters, city picker, similar events, analytics wiring, README
  - short focused sessions for single bugs (sort menu, Android dark mode, share link)
- I split the work so parallel sessions never touched the same files, and did the merges myself with merge commits.
- Each task: implement, typecheck + lint + tests, I read the diff and tested on iOS and Android, then one commit.
- Reviews:
  - /code-review (built in) on the data layer
  - /pr-context + /pr-council, my own skills: three independent reviewers, a debate round, a judge and a verifier per finding. Run twice: after the logic merge and before the README.
- What I corrected or stopped:
  - deep links had to be exp:// for Expo Go
  - search analytics must never send the raw query
  - stopped an over-long cache investigation and made the call (max-age=0)
  - review fixes went in separate commits named after the fix, not "address review"
  - cut the first-launch city sheet and the payload guard as out of scope
