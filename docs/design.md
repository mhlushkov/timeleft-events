# Events redesign — implementation spec

> **For Claude Code.** Redesign the Events list and Event detail screens to match this spec. Tokens, type scale, layout constants and the availability logic are already written in `src/constants/Colors.ts` (delivered with this file): use it, don't re-invent values. Keep the existing data layer, cleaning, search (typo/accent tolerant) and routing; this is a UI + small-state change.
>
> **Constraints (unchanged):** React Native 0.88, Expo SDK 58, Expo Go, Expo Router native Stack, iOS 26 translucent large-title header (content scrolls under it). `StyleSheet.create` + `useThemeColors()` only. System font only. No new packages beyond what Expo Go ships (`expo-symbols` on iOS, `@expo/vector-icons` Material icons on Android and web; `expo-system-ui` for the root background; AsyncStorage is fine). Light + dark, WCAG AA, touch targets ≥ 44pt. FlashList with 1,000+ items.
>
> **Work order:** 1) tokens + `useThemeColors` returns `Colors[scheme]` and `TypeColors[scheme]` → 2) EventCard + CapacityBar + Badge → 3) list header (city button, search, chips, filter/sort row, result line, banner) → 4) FilterSheet → 5) city storage + first-launch sheet + city picker → 6) list states → 7) Event detail + not-found → 8) checklist at the bottom.

---

## 1. Tokens

All in `src/constants/Colors.ts`:

- `Colors.light / Colors.dark`: background, surface, surfaceAlt, pressed, track, text, textMuted, border, borderStrong, accent, onAccent, selectedFill, onSelected, onSelectedMuted, live, liveDotOnSelected, liveSoft, almostFull, almostFullBar, warnSoft, warnText, full, barNeutral, cancelled, cancelledSoft, past, pastSoft, overlay.
- `TypeColors[scheme][type] = { fg, tile }` for dinner / drink / run / brunch / other.
- `TypeMeta[type] = { label, sfSymbol, fallback }`: Dinner `fork.knife` 🍽️, Drinks `wineglass` 🍷, Run `figure.run` 🏃, Brunch `cup.and.saucer` ☕️, Other → label "Event" `sparkles` ✨.
- `Space` 4/8/12/16/20/24/32/40, `Radius` xs 6, sm 10, md 12, lg 14, card 16, sheet 20, pill 999.
- `Type` text styles (largeTitle, display, title2, stateTitle, cardTime, headline, body, subhead, chip, footnote, caption, badge, stubDay, stubLabel). Times and counts use `fontVariant: ['tabular-nums']`.
- `Layout`: cardHeight 104, cardGap 10, estimatedItemSize 114, minTouch 44.
- `capacityView(colors, status, booked, capacity)` → `{ showBar, ratio, label, color, weight, fill }`, used by card **and** detail.
- Geometry StyleSheets: `cardStyles`, `chipStyles`, `searchStyles`, `bannerStyles`, `buttonStyles`.

Colour rule: **colour means something**. Neutral when nothing needs attention; amber for almost full; dark for full; green only for live; red only for cancelled/error; accent (paprika) for primary actions, links and the filter badge.

---

## 2. Events list screen (top → bottom)

Everything above the cards is the FlashList `ListHeaderComponent` (so it scrolls under the native header). Screen bg = `background`. Horizontal padding 16 everywhere.

### 2.1 Native header
Expo Router Stack, `title: "Events"`, `headerLargeTitle: true`, `headerTransparent: true` + `headerBlurEffect` (iOS), `contentInsetAdjustmentBehavior="automatic"` on the list. Android: normal header.

### 2.2 CityButton (new — directly under the title)
- Row: padding `0 16 6`. Pressable, height 40 (hitSlop 4 → 44), gap 6: pin icon (`mappin` / 📍) 18 in `accent` · city label `headline` (17/22 600) `text` · chevron-down 14 `textMuted`.
- Label: one city → "Paris"; several → "Paris, Lisbon" (if > 2: "Paris + 2 more", numberOfLines 1); none → "All cities".
- Tap → opens **CityPicker** (§4.3).
- a11y: role button, label "City: Paris. Change city".

### 2.3 SearchField
- h 44 · radius 12 · bg `surfaceAlt` · padL 12 / padR 4 · gap 8.
- Leading `magnifyingglass` 17 `textMuted`. Input `body` 17/22, `text`; placeholder "Search dinner, Soho, Zürich…" in `textMuted`.
- Clear: `xmark.circle.fill` 18 (`barNeutral` fill, white x) inside a 36×36 button, hitSlop 4; visible only when value ≠ "". Don't use iOS `clearButtonMode`.
- Focused: 2pt inner ring `accent`.
- `returnKeyType="search"`, `autoCorrect={false}`, `autoCapitalize="none"`, debounce 150 ms.

### 2.4 StatusChips (summary + filter)
- Horizontal ScrollView, `contentContainerStyle` padX 16, gap 8, marginTop 12, no indicator.
- Chips in order: All · Upcoming · Live · Past · Cancelled, each with a count (counts are for the **current city selection**, before status filtering).
- Chip: h 36 (hitSlop 4) · radius 18 · padX 14 · gap 6 · label `chip` 15/20 500 · count 600 tabular `textMuted`.
  - Unselected: bg `surface`, 1pt `border`. Pressed: bg `pressed`.
  - Selected: bg + border `selectedFill`, label `onSelected` weight 600, count `onSelectedMuted`, leading checkmark 14 (`onSelected`), padL 10.
  - Live chip: 8pt dot before the label, `live` (unselected) / `liveDotOnSelected` (selected).
- Behaviour: multi-toggle. Default = Upcoming + Live. Tapping "All" selects only All. Deselecting the last chip falls back to All.
- a11y: role button, `accessibilityState={{ selected }}`, label "Upcoming, 44 events".

### 2.5 Filter / sort row
marginTop 12, row, space-between.
- **FilterButton**: h 36 · radius 18 · 1pt `border` · bg `surface` · padL 12 padR 14 (padR 8 with badge) · gap 8 · icon `slider.horizontal.3` 16 · "Filters" 15/20 600.
  Badge: min 20×20, radius 10, bg `accent`, text `onAccent` 12/20 700, padX 6. Number = active filter **groups** among: type, only-with-spots. Hidden at 0. **City is not a filter here** (it has its own control). a11y label "Filters, 2 active".
- **SortButton**: plain text button h 36, hitSlop 8: "Sort:" `textMuted` 500 + current sort 600 `text` + chevron-down 14. Opens the FilterSheet scrolled to Sort (or a native menu).

### 2.6 Stale banner (only when a refresh failed and cached data is shown)
h 40 · radius 12 · margin `12 16 0` · bg `warnSoft` · padL 12 padR 4 · gap 10 · refresh icon 16 `warnText` · "Couldn't refresh. Showing last data." `footnote` 13/18 600 `warnText` · "Retry" button 36 high, 13 700 underlined, hitSlop 4. `accessibilityLiveRegion="polite"`. Disappears after the next successful fetch.

### 2.7 Result line
padding `16 16 8` · `footnote` `textMuted`. "48 events in Paris" / "214 events" (all cities) / "38 events in 2 cities". Singular "1 event".

### 2.8 Event list
FlashList, `estimatedItemSize={114}`, `getItemType={item => item.status}`, items separated by 10, padX 16, padBottom = safe area + 24. Pull-to-refresh with native `RefreshControl`.

---

## 3. EventCard (the core)

Fixed height **104**, `cardStyles.card`: row, gap 12, padding 12, radius 16, 1pt border, bg `surface`, **no shadow, no animation**. One `Pressable` for the whole card → push detail. Pressed: bg `pressed`; Android `android_ripple`. Wrap in `React.memo`, keyed by id.

```
┌──────────────────────────────────────────────────┐
│ ┌──────┐  19:30  🍴 Dinner              [● Live] │  row 1 (24)
│ │ SAT  │  Le Marais · Paris                      │  row 2 (20)
│ │  12  │  ▬▬▬▬▬▬▬▬▬▬▬▬▬▬░░░░  2 spots left       │  row 3 (18)
│ │ DEC  │                                         │
│ └──────┘                                         │
└──────────────────────────────────────────────────┘
```

- **Date stub** 60×78, radius 12, bg = type `tile`, text = type `fg`: weekday `stubLabel` (11/13 700 caps +0.6), day `stubDay` (26/30 800 tabular), month `stubLabel`. Dates are in the **event city's** time zone.
- **Right column** flex 1, minWidth 0, `justifyContent: 'space-between'`.
  - Row 1 (h 24, gap 8): time `cardTime` 20/24 700 tabular · type tag (icon 16 + label 13/16 600 in type `fg`, gap 4) · spacer · Badge (only when status ≠ upcoming).
  - Row 2: "zone · city" `subhead` 15/20 `textMuted`, `numberOfLines={1}`.
  - Row 3 (h 18, gap 10): CapacityBar (flex 1) + label `caption` 13/16, from `capacityView`.
- **Status variants**
  - upcoming: as above.
  - live: Badge Live, card border = `live`.
  - past: stub bg `surfaceAlt`; stub text, time and type tag go `textMuted`; Badge Past; row 3 "9 of 12 joined".
  - cancelled: same muting as past + time `textDecorationLine: 'line-through'`; Badge Cancelled; no bar, "Not taking guests".
  - Do **not** use opacity for muting (it breaks AA contrast).
- a11y: `accessibilityRole="button"`, one label reading the whole card: "Dinner, Sat 12 Dec at 19:30, Le Marais, Paris, Live, 2 spots left".

### 3.1 Badge
h 22 · radius 11 · padX 8 · gap 5 · `badge` 12/16 700.
Live: bg `liveSoft`, text + 6pt dot `live` · Past: bg `pastSoft`, text `past` · Cancelled: bg `cancelledSoft`, text `cancelled`.

### 3.2 CapacityBar + label (`capacityView`)
Card: track h 6 radius 3 bg `track`; fill width = booked/capacity.

| Case | Bar | Label | Colour / weight |
|---|---|---|---|
| booked unknown | none | "Availability unknown · 12 seats" | textMuted 500 |
| left = 0 | full, `full` | "Full" | text 700 |
| ≥ 80 % or ≤ 3 left | `almostFullBar` | "N spots left" (≤ 3, "1 spot left") else "Almost full" | almostFull 700 |
| otherwise | `barNeutral` | "N spots left" | textMuted 500 |
| past | `barNeutral` (if known) | "N of M joined" / "Finished" | textMuted 500 |
| cancelled | none | "Not taking guests" | textMuted 500 |

---

## 4. City choice (new flow)

### 4.1 Storage
- AsyncStorage key `events.cityPreference` → `{ cities: string[] }` where `[]` means **all cities**. Missing key = never asked.
- A small hook `useCityPreference()` → `{ cities, setCities, hasAnswered, loading }`. The list filters by `cities` (empty = no city filter). Chip counts and the result line respect it.

### 4.2 First-launch sheet ("CityWelcome")
- Show once, on the Events list, when `hasAnswered === false`. **Never** when the app was opened through an event deep link (the person wants that event).
- iOS: `presentation: 'formSheet'` route (e.g. `app/city-welcome.tsx`) with `sheetAllowedDetents: [0.92]`, `sheetGrabberVisible: true`, radius 20. Android: RN `Modal` `animationType="slide"` with the same layout.
- Layout (bg `surface`):
  - Grabber 36×5 `borderStrong`.
  - padding `20 20 0`: title "Where do you want to meet people?" 26/32 700; subtitle 6 below: "Pick a city and we'll show its events first." `subhead` `textMuted`.
  - City grid, padding `20 16 0`: 2 columns, gap 8. Each option h 48, radius 12, padX 14: name 16/20 600 + country 12/15 `textMuted` underneath. Unselected: bg `surface`, 1pt `border`. Selected: bg + 1.5pt border `selectedFill`, name `onSelected`, country `onSelectedMuted`, checkmark 16 at the right. Single-select (`accessibilityRole="radio"`).
  - Footer padding `12 16` + safe area: primary button (`buttonStyles.primary`, bg `accent`, text `onAccent` 17/22 600): "Show events in Paris" — disabled (bg `surfaceAlt`, text `textMuted`, label "Choose a city") until one is picked. Under it a 44-high text button "Not now, show all cities" 15/20 600 `text`. Under that, centred `footnote`-sized line in `textMuted` (13/18 400): "You can change your city anytime at the top of Events."
- Results: primary → save `[city]`, close. "Not now" **and** swipe-down → save `[]` (all cities), close. Either way it never appears again.

### 4.3 CityPicker (opened from CityButton)
- Same sheet type, large detent. Header 48: "Cancel" (accent, left) · "Cities" headline · "Done" (accent 600, right).
- First row: "All cities" card (h 52, radius 14, bg `background`, globe icon 20, label 17 600, total count right `textMuted`). Selecting it clears the city selection.
- Section label "Pick one or more" (`footnote` `textMuted`, padding `18 20 6`).
- List of the 14 cities (from the data, alphabetical; names keep accents: Kraków, São Paulo, Zürich): row h 48, bottom hairline, name 17 (600 when selected) + country 13 `textMuted`, event count right `textMuted` tabular, then a 24pt circle: unselected 1.5pt `borderStrong` ring, selected filled `selectedFill` with a white checkmark.
- Multi-select. Done → save; Cancel/swipe → discard. Selecting nothing = all cities.

---

## 5. FilterSheet

- Formsheet on iOS (detent ≈ 0.55), slide Modal on Android. Radius 20 top, grabber 36×5.
- Header 48: "Reset" (accent, left) · "Filters" headline · close button (30pt `surfaceAlt` circle with xmark, in a 44 hit area).
- Body padX 16, sections gap 24, section label `footnote` `textMuted`:
  1. **Sort by**: 3-way segmented: container padding 3, radius 12, bg `surfaceAlt`; segments h 38, radius 9; selected = bg `surface` + subtle shadow `0 1 2 rgba(27,23,20,.12)`, 600. Options: Soonest · Most spots · Most popular. `accessibilityRole="radio"`.
  2. **Type**: chips h 40 radius 20 with type icon 18 in type `fg`: Dinner, Drinks, Run. Selected = bg type `tile` + 1.5pt type `fg` border, label weight 600. Multi-select.
  3. **Only with spots left**: row min-h 52, radius 14, bg `background`, padL 16 padR 14; label `body` + helper "Hides full events" `footnote` 400 `textMuted`; native `Switch` with `trackColor.true = live`.
- **No city section** (city lives in the CityButton).
- Sticky footer: top hairline, padding `12 16` + safe area, primary button "Show 31 events in Paris" with a live count of what the current draft would return. Apply on tap; swipe-down discards the draft.

---

## 6. List states

All centred states share one **StateView** component: icon in a 64pt circle (margin-bottom 8) · title `stateTitle` 20/24 700 · body `subhead` `textMuted` · optional button (`buttonStyles.compact`, accent) marginTop 16. Stack gap 8, padX 40, nudged up (padBottom 80).

| State | Icon circle | Title | Body | Action |
|---|---|---|---|---|
| Loading (first load, no cache) | — | — | — | 5 static skeleton cards at exact card geometry, bg `surface` with `surfaceAlt` blocks (stub 60×78, line 120×16, line ~60 %×12, bar 100 %×6); 4 skeleton chips; no shimmer |
| Error (no cache) | `cancelledSoft` + wifi.slash `cancelled` | "Couldn't load events" | "Check your connection and try again." | Retry |
| Empty (API returned 0) | type-dinner tile + calendar | "No events yet" | "New events will appear here. Pull down to check again." | none; hide search/chips |
| No results (search/filters) | `surfaceAlt` + magnifier `textMuted` | "No matches" | `Nothing for "sushi zrh" with 2 filters on. Try fewer filters or another word.` (echo query + filter count, adapt when one is absent) | "Clear filters" (accent) + text button "Clear search" (accent) when there's a query; keep header controls visible |
| Refresh failed, cache shown | — | — | — | Stale banner §2.6 above the result line |

Pull-to-refresh always uses the native spinner.

---

## 7. Event detail

Route pushed from a card or opened via deep link. Native header small title, back label "Events". ScrollView bg `background`, padding `16 16`, gap 12, bottom padding = action bar height.

1. **Status banner** (only if not upcoming), padding `12 14`, radius 14, row gap 10, `subhead` 600:
   - Live: bg `liveSoft`, text `live`, 10pt dot with 4pt halo (`live` at 22 %): "Happening now · started at 18:15".
   - Past: bg `pastSoft`, text `past`: "This event has already happened".
   - Cancelled: bg `cancelledSoft`, text `cancelled`: "This event was cancelled".
2. **Hero** (padX 4, gap 4):
   - Type row (margin-bottom 12): 36×36 tile radius 10 in type `tile` with icon 20 in type `fg` + label `headline` in type `fg`.
   - Date `title2` 22/28 700: "Saturday, 12 December".
   - Time row baseline-aligned, gap 8: time `display` 56/60 800 tabular + "Paris time" `headline` 500 `textMuted` (event's IANA zone, labelled with the city name).
   - Relative line `subhead` `textMuted`: "In 3 days" / "Tomorrow" / "Today". If the device time zone differs from the event's, add: "20:30 your time".
3. **Location card**: bg `surface`, 1pt `border`, radius 16, padding 16, row gap 14: 44pt circle `surfaceAlt` with pin 20 · zone `headline` + "City, Country" `subhead` `textMuted`.
4. **Capacity card** (same shell, column gap 14): row space-between: "5 of 6 booked" `headline` + label from `capacityView` (15/20). Visual:
   - capacity ≤ 12: seat dots, 28pt circles gap 8, booked = the bar fill colour from `capacityView`, free = 2pt dashed `barNeutral` ring. `accessibilityLabel` "5 of 6 seats booked".
   - capacity > 12: bar h 8 radius 4.
   - Unknown booked: no visual, label only. Cancelled: hide the card.
5. **Bottom action bar** (absolute bottom): bg `surface`, top hairline, padding `12 16` + safe area. Full-width primary **"Share event"** (h 52, radius 14, accent, share icon 20 + label) → native `Share.share` with the deep link. **Future Book:** Book becomes the full-width accent button and Share moves to a 52×52 square secondary button (bg `surfaceAlt`, icon only, a11y label "Share") on its left. Leave the layout ready for that.

### 7.1 Not found (bad/old deep link)
StateView: `surfaceAlt` circle + broken-link icon · "This event isn't available" · "The link may be out of date, or the event was removed." · button "Browse events" → `router.replace('/')` (the stack may be empty after a cold deep link, so don't rely on `back()`).

---

## 8. Dark mode
Everything reads from `useThemeColors()`; no hard-coded hex in components. Selected chips invert (light fill, dark text). Dark accent button uses `onAccent` (#1B0E08), not white.

## 9. Acceptance checklist
- [ ] No hard-coded colours/sizes outside `Colors.ts`; light + dark both correct.
- [ ] Every interactive element ≥ 44pt (via size or hitSlop); every icon-only button has `accessibilityLabel`.
- [ ] Card height is fixed at 104; FlashList `estimatedItemSize` 114; card memoised; no shadows or animations in the list.
- [ ] 4–5 cards visible on a 6.1" iPhone with the header controls shown.
- [ ] Muted states use colour, not opacity; status is always written in text, never colour alone.
- [ ] City: first-launch sheet appears exactly once, never on a deep-link launch; skip = all cities; CityButton always shows the current choice; filter sheet has no city section; counts and result line respect the city.
- [ ] All list states reachable (loading, error, empty, no results, stale banner) and detail not-found works from a cold deep link.
- [ ] Times show in the event city's zone with the city label; accents render (São Paulo, Zürich, Kraków).
- [ ] `npx tsc --noEmit` and lint pass; runs in Expo Go on iOS and Android.
