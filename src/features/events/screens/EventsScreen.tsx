import { FlashList, type ListRenderItem } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  TrackedPressable,
  useImpressionTracking,
  useTrack,
  useTrackOnce,
  type ListItemTracking,
} from '@/analytics/react';
import { Icon } from '@/components/Icon';
import { useThemeColors, useTypeColors } from '@/components/Themed';
import { Layout, Radius, Space, Type } from '@/constants/Colors';
import { APP_LOCALE } from '@/constants/Locale';
import { useIsOnline } from '@/lib/network';

import { EventsPayloadError } from '../api/fetchEvents';
import { EventCard } from '../components/EventCard';
import { CityButton } from '../components/CityButton';
import { CityPicker, type CityOption } from '../components/CityPicker';
import { FilterSheet } from '../components/FilterSheet';
import { FilterSortRow } from '../components/FilterSortRow';
import { ListSkeleton } from '../components/ListSkeleton';
import { SearchField } from '../components/SearchField';
import { StateView } from '../components/StateView';
import { StatusChips } from '../components/StatusChips';
import { TYPE_META } from '../components/typeMeta';
import { useEventQuery, type SheetQuery } from '../hooks/useEventQuery';
import { useEvents } from '../hooks/useEvents';
import { useNow } from '../hooks/useNow';
import {
  applyQuery,
  countActiveFilters,
  countByStatus,
  formatResultLine,
  getStatus,
  sortEvents,
  type FilterQuery,
} from '../logic';
import { DEFAULT_QUERY, type DiningEvent, type EventStatus, type SortKey } from '../types';

interface Row {
  event: DiningEvent;
  status: EventStatus;
}

// Module-level so it stays stable and memoised cards do not re-render.
const CARD_TRACKING: ListItemTracking = { impressionName: 'TML_event_card_impression', elementId: 'event_card' };
// `source` tells the detail view event how it was opened (no param = a link).
const openEvent = (id: string) => router.push({ pathname: '/event/[id]', params: { id, source: 'list' } });
const renderItem: ListRenderItem<Row> = ({ item, index }) => (
  <EventCard event={item.event} status={item.status} onPress={openEvent} tracking={CARD_TRACKING} position={index} />
);
const keyExtractor = (item: Row) => item.event.id;
const rowEventId = (item: Row) => item.event.id;
const getItemType = (item: Row) => item.status;
const Separator = () => <View style={styles.separator} />;

export default function EventsScreen() {
  const c = useThemeColors();
  const dinner = useTypeColors().dinner;
  const insets = useSafeAreaInsets();
  const now = useNow();
  const isOnline = useIsOnline();
  const track = useTrack();
  const impressions = useImpressionTracking(CARD_TRACKING, rowEventId);
  const { data, dataUpdatedAt, error, isPending, isError, isFetching, refetch } = useEvents();
  const [isPullRefreshing, setIsPullRefreshing] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [cityPickerOpen, setCityPickerOpen] = useState(false);
  const {
    query,
    deferredQuery,
    setSearch,
    clearSearch,
    showAllStatuses,
    toggleStatus,
    applySheet,
    setSort,
    setCities,
    clearFilters,
  } = useEventQuery();

  // Everything except the status filter: the chips count over this, so chips and list always agree.
  const beforeStatus = useMemo(
    () => (data ? applyQuery(data, { ...deferredQuery, statuses: [] }, now) : []),
    [data, deferredQuery, now],
  );
  const counts = useMemo(() => countByStatus(beforeStatus, now), [beforeStatus, now]);

  // Status is computed once per row here so cards stay memoised and FlashList can recycle by status.
  const rows = useMemo<Row[]>(() => {
    const byStatus = applyQuery(beforeStatus, { ...NO_FILTER, statuses: deferredQuery.statuses }, now);
    return sortEvents(byStatus, deferredQuery.sort, now).map((event) => ({ event, status: getStatus(event, now) }));
  }, [beforeStatus, deferredQuery.statuses, deferredQuery.sort, now]);

  // Picker counts: everything applied except the city choice itself (same rule as the status chips).
  const cities = useMemo(
    () => (data ? cityOptions(applyQuery(data, { ...deferredQuery, cityIds: [] }, now), data) : []),
    [data, deferredQuery, now],
  );
  const types = useMemo(() => (data ? typeOptions(data) : []), [data]);
  const selectedCityNames = useMemo(
    () => cities.filter((city) => query.cityIds.includes(city.id)).map((city) => city.name),
    [cities, query.cityIds],
  );
  const activeFilters = countActiveFilters(query);
  // What "Clear filters" would undo: type/spots, plus the status chips when they differ from the default.
  // City is a choice of its own (city button) and stays.
  const filtersToClear = activeFilters + (sameStatuses(query.statuses, DEFAULT_QUERY.statuses) ? 0 : 1);

  // Live count for the sheet's "Show N events" button: the draft plus the current search and chips.
  const countFor = useCallback(
    (draft: SheetQuery) => (data ? applyQuery(data, { ...deferredQuery, ...draft }, now).length : 0),
    [data, deferredQuery, now],
  );
  const openSheet = useCallback(() => setSheetOpen(true), []);
  const closeSheet = useCallback(() => setSheetOpen(false), []);
  const onApplySheet = useCallback(
    (draft: SheetQuery) => {
      applySheet(draft);
      setSheetOpen(false);
    },
    [applySheet],
  );
  // The native menu is not a TrackedPressable, so the pick is tracked here.
  const onSortChange = useCallback(
    (sort: SortKey) => {
      track({ name: 'TML_sort_change', elementId: 'sort_menu', relatedEventId: null, props: { sort } });
      setSort(sort);
    },
    [setSort, track],
  );
  // Length only: the search text itself may contain personal data. Both values come from the deferred
  // query, so a fast submit never pairs the new text with the previous text's results.
  const onSearchSubmit = useCallback(
    () =>
      track({
        name: 'TML_search_submit',
        elementId: 'search_field',
        relatedEventId: null,
        props: { queryLength: deferredQuery.search.trim().length, resultCount: rows.length },
      }),
    [deferredQuery.search, rows.length, track],
  );
  const openCityPicker = useCallback(() => setCityPickerOpen(true), []);
  const closeCityPicker = useCallback(() => setCityPickerOpen(false), []);
  const onCitiesDone = useCallback(
    (cityIds: number[]) => {
      setCities(cityIds);
      setCityPickerOpen(false);
    },
    [setCities],
  );

  // Only a user pull shows the spinner; background refetches stay silent.
  const onRefresh = useCallback(async () => {
    track({ name: 'TML_event_list_refresh', elementId: 'event_list', relatedEventId: null });
    setIsPullRefreshing(true);
    try {
      await refetch();
    } finally {
      setIsPullRefreshing(false);
    }
  }, [refetch, track]);

  // Once per visit, when the first events are in.
  useTrackOnce(
    data
      ? { name: 'TML_event_list_view', elementId: 'event_list', relatedEventId: null, props: { resultCount: rows.length } }
      : null,
  );

  if (isPending) return <ListSkeleton />;

  if (isError && !data) {
    // Retry needs no busy state: with no data yet, TanStack resets the query to 'pending' on refetch,
    // so the loader above shows while it runs.
    return (
      <View style={[styles.fill, { backgroundColor: c.background }]}>
        <StateView
          icon={{ name: 'wifi.slash', fallback: '⚠️', color: c.cancelled, background: c.cancelledSoft }}
          title="Couldn’t load events"
          body={
            error instanceof EventsPayloadError
              ? 'Something went wrong on our side. Please try again later.'
              : 'Check your connection and try again.'
          }
          action={{
            label: 'Retry',
            accessibilityLabel: 'Retry loading events',
            onPress: () => refetch(),
            analytics: { name: 'TML_retry_click', elementId: 'error_retry', relatedEventId: null, props: { screen: 'list' } },
          }}
        />
      </View>
    );
  }

  const hasEvents = data !== undefined && data.length > 0;
  const banner = !isOnline ? (
    <OfflineBanner updatedAt={dataUpdatedAt} />
  ) : isError && !isFetching ? (
    <RefreshFailedBanner onRetry={() => refetch()} />
  ) : null;

  // On iOS 26 the native navigation bar is see-through glass and content extends under it.
  // "automatic" lets iOS inset both the content and the refresh spinner below it.
  return (
    <>
      <FlashList
        data={rows}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        getItemType={getItemType}
        {...impressions}
        ItemSeparatorComponent={Separator}
        refreshing={isPullRefreshing}
        onRefresh={onRefresh}
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: c.background }}
        contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + Space.xl }]}
        ListEmptyComponentStyle={styles.fill}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListHeaderComponent={
          hasEvents ? (
            <View>
              <CityButton cityNames={selectedCityNames} onPress={openCityPicker} />
              <SearchField value={query.search} onChangeText={setSearch} onClear={clearSearch} onSubmit={onSearchSubmit} />
              <StatusChips
                selected={query.statuses}
                counts={counts}
                onSelectAll={showAllStatuses}
                onToggle={toggleStatus}
              />
              <FilterSortRow
                activeFilters={activeFilters}
                sort={query.sort}
                onOpenFilters={openSheet}
                onSortChange={onSortChange}
              />
              {banner}
              <Text style={[Type.footnote, styles.resultLine, { color: c.textMuted }]}>
                {formatResultLine(rows.length, selectedCityNames)}
              </Text>
            </View>
          ) : (
            banner
          )
        }
        ListHeaderComponentStyle={styles.header}
        ListEmptyComponent={
          hasEvents ? (
            <NoMatches
              search={query.search}
              filters={filtersToClear}
              onClearFilters={clearFilters}
              onClearSearch={clearSearch}
            />
          ) : (
            <StateView
              icon={{ name: 'calendar', fallback: '📅', color: dinner.fg, background: dinner.tile }}
              title="No events yet"
              body="New events will appear here. Pull down to check again."
            />
          )
        }
      />
      <FilterSheet
        visible={sheetOpen}
        value={query}
        cityNames={selectedCityNames}
        cityIds={query.cityIds}
        types={types}
        countFor={countFor}
        onApply={onApplySheet}
        onClose={closeSheet}
      />
      <CityPicker
        visible={cityPickerOpen}
        cities={cities}
        selectedIds={query.cityIds}
        onDone={onCitiesDone}
        onCancel={closeCityPicker}
      />
    </>
  );
}

const NO_FILTER: Omit<FilterQuery, 'statuses' | 'sort'> = { search: '', cityIds: [], types: [], onlyAvailable: false };

/**
 * Every city in the data (so none disappears while filtering), alphabetical with accents respected
 * (Kraków, São Paulo, Zürich), each with its count in `matching`.
 */
function cityOptions(matching: readonly DiningEvent[], all: readonly DiningEvent[]): CityOption[] {
  const byId = new Map<number, CityOption>();
  for (const e of all) {
    if (!byId.has(e.city.id)) byId.set(e.city.id, { id: e.city.id, name: e.city.name, country: e.city.country, count: 0 });
  }
  for (const e of matching) {
    const city = byId.get(e.city.id);
    if (city) city.count += 1;
  }
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
}

const TYPE_ORDER = Object.keys(TYPE_META);

/** Types present in the data: known ones in design order (dinner, drink, run, brunch), then the rest. */
function typeOptions(events: readonly DiningEvent[]): string[] {
  const rank = (t: string) => (TYPE_ORDER.includes(t) ? TYPE_ORDER.indexOf(t) : TYPE_ORDER.length);
  return [...new Set(events.map((e) => e.type))].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

function sameStatuses(a: readonly EventStatus[], b: readonly EventStatus[]): boolean {
  return a.length === b.length && a.every((s) => b.includes(s));
}

interface NoMatchesProps {
  search: string;
  filters: number;
  onClearFilters: () => void;
  onClearSearch: () => void;
}

/** Search/filters returned nothing (docs/design.md §6). Offers only the actions that would change the result. */
function NoMatches({ search, filters, onClearFilters, onClearSearch }: NoMatchesProps) {
  const c = useThemeColors();
  const term = search.trim();
  const what = term !== '' ? `Nothing for “${term}”` : 'Nothing here';
  const withFilters = filters === 0 ? '' : ` with ${filters} ${filters === 1 ? 'filter' : 'filters'} on`;
  const hint = filters > 0 && term !== '' ? 'Try fewer filters or another word.' : filters > 0 ? 'Try fewer filters.' : 'Try another word.';
  const clearFilters = { label: 'Clear filters', onPress: onClearFilters };
  const clearSearch = { label: 'Clear search', onPress: onClearSearch };

  return (
    <StateView
      icon={{ name: 'magnifyingglass', fallback: '🔍', color: c.textMuted, background: c.surfaceAlt }}
      title="No matches"
      body={`${what}${withFilters}. ${hint}`}
      action={filters > 0 ? clearFilters : term !== '' ? clearSearch : undefined}
      secondaryAction={filters > 0 && term !== '' ? clearSearch : undefined}
    />
  );
}

// Device time zone: "when did *I* last load this", not an event's city time.
const updatedAtFormat = new Intl.DateTimeFormat(APP_LOCALE, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** Offline with cached events on screen. The list reloads by itself on reconnect (useEvents). */
function OfflineBanner({ updatedAt }: { updatedAt: number }) {
  const c = useThemeColors();
  return (
    <View accessibilityLiveRegion="polite" style={[styles.banner, { backgroundColor: c.warnSoft }]}>
      <Icon name="wifi.slash" fallback="⚠️" size={16} color={c.warnText} />
      <Text style={[Type.footnote, styles.fill, { color: c.warnText }]}>
        You’re offline. Showing events from {updatedAtFormat.format(updatedAt)}
      </Text>
    </View>
  );
}

/** Online, but a refresh failed while cached events are on screen (docs/design.md §2.6). */
function RefreshFailedBanner({ onRetry }: { onRetry: () => void }) {
  const c = useThemeColors();
  return (
    <View accessibilityLiveRegion="polite" style={[styles.banner, { backgroundColor: c.warnSoft }]}>
      <Icon name="arrow.clockwise" fallback="↻" size={16} color={c.warnText} />
      <Text style={[Type.footnote, styles.fill, { color: c.warnText }]}>Couldn’t update events</Text>
      <TrackedPressable
        analytics={{ name: 'TML_retry_click', elementId: 'refresh_failed_retry', relatedEventId: null, props: { screen: 'list' } }}
        accessibilityRole="button"
        accessibilityLabel="Retry updating events"
        hitSlop={Layout.hitSlop}
        onPress={onRetry}
        style={styles.bannerButton}>
        <Text style={[Type.footnote, styles.bannerButtonText, { color: c.warnText }]}>Retry</Text>
      </TrackedPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  listContent: { flexGrow: 1, paddingHorizontal: Space.md },
  header: { marginHorizontal: -Space.md },
  resultLine: { paddingHorizontal: Space.md, paddingTop: Space.md, paddingBottom: Space.xs },
  separator: { height: Layout.cardGap },
  banner: {
    height: 40,
    borderRadius: Radius.md,
    marginHorizontal: Space.md,
    marginTop: Space.sm,
    paddingLeft: Space.sm,
    paddingRight: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bannerButton: { height: 36, paddingHorizontal: Space.xs, justifyContent: 'center' },
  bannerButtonText: { fontWeight: '700', textDecorationLine: 'underline' },
});
