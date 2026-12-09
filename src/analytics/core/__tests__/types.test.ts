/**
 * Compile-time contract. `npm run typecheck` fails if any `@ts-expect-error`
 * line below starts compiling, i.e. if the catalog stops enforcing its props.
 */
import { ANALYTICS_CATALOG } from '../catalog';
import { createImpressionDeduper } from '../impressions';
import { createAnalyticsClient } from '../queue';
import { jsonSerializer } from '../serializer';
import { createMockTransport } from '../transport';
import type { ClickEventName, ImpressionEventName, ViewEventName } from '../types';

const client = createAnalyticsClient({
  transport: createMockTransport({ logger: null }),
  serializer: jsonSerializer,
  generateId: () => 'id',
  now: () => 0,
});

describe('catalog', () => {
  it('every name follows TML_<object>_<action> in snake_case', () => {
    for (const name of Object.keys(ANALYTICS_CATALOG)) {
      expect(name).toMatch(/^TML_[a-z]+(_[a-z]+)+$/);
    }
  });

  it('declares the agreed kinds', () => {
    expect(ANALYTICS_CATALOG.TML_event_card_impression.kind).toBe('impression');
    expect(ANALYTICS_CATALOG.TML_event_card_click.kind).toBe('click');
    expect(ANALYTICS_CATALOG.TML_event_list_view.kind).toBe('view');
    expect(ANALYTICS_CATALOG.TML_full_event_suggestion_impression.kind).toBe('impression');
    expect(ANALYTICS_CATALOG.TML_full_event_suggestion_click.kind).toBe('click');
    expect(ANALYTICS_CATALOG.TML_similar_list_view.kind).toBe('view');
    expect(ANALYTICS_CATALOG.TML_retry_click.kind).toBe('click');
  });
});

describe('type safety', () => {
  it('accepts valid calls', () => {
    client.track({ name: 'TML_sort_change', elementId: 'sort_sheet', relatedEventId: null, props: { sort: 'popularity' } });
    client.track({ name: 'TML_event_share_click', elementId: 'share_button', relatedEventId: 'evt_1' });
    const click: ClickEventName = 'TML_event_card_click';
    const impression: ImpressionEventName = 'TML_event_card_impression';
    const view: ViewEventName = 'TML_event_detail_view';
    expect([click, impression, view]).toHaveLength(3);
  });
});

/** Type-checked by `tsc`, never executed: the invalid calls would not make sense at runtime. */
export function compileTimeOnlyChecks() {
  // @ts-expect-error unknown event name
  client.track({ name: 'TML_unknown_event', elementId: 'x', relatedEventId: null });

  // @ts-expect-error missing required props
  client.track({ name: 'TML_event_card_click', elementId: 'event_card', relatedEventId: 'evt_1' });

  client.track({
    name: 'TML_event_card_click',
    elementId: 'event_card',
    relatedEventId: 'evt_1',
    // @ts-expect-error wrong prop type
    props: { position: 'first' },
  });

  client.track({
    name: 'TML_sort_change',
    elementId: 'sort_sheet',
    relatedEventId: null,
    // @ts-expect-error value outside the SortKey union
    props: { sort: 'price' },
  });

  client.track({
    name: 'TML_event_card_click',
    elementId: 'event_card',
    relatedEventId: 'evt_1',
    // @ts-expect-error prop that is not in the catalog
    props: { position: 1, extra: true },
  });

  // @ts-expect-error relatedEventId must be explicit (null when none)
  client.track({ name: 'TML_event_share_click', elementId: 'share_button' });

  // @ts-expect-error elementId is required
  client.track({ name: 'TML_event_share_click', relatedEventId: null });

  client.track({
    name: 'TML_search_submit',
    elementId: 'search_bar',
    relatedEventId: null,
    // @ts-expect-error the raw search text is never tracked (may contain personal data)
    props: { query: 'jane@example.com', queryLength: 16, resultCount: 0 },
  });

  // @ts-expect-error a click is not an impression
  const notImpression: ImpressionEventName = 'TML_event_card_click';
  // @ts-expect-error an impression is not a click
  const notClick: ClickEventName = 'TML_event_card_impression';

  // @ts-expect-error the deduper only takes impression names
  createImpressionDeduper().shouldFire('TML_event_card_click', 'evt_1');

  return [notImpression, notClick];
}
