import type { EventStatus, SortKey } from '../../features/events/types';

export type EventKind = 'impression' | 'click' | 'view';

/** Values that survive any serializer (JSON now, MessagePack later). */
export type PropValue = string | number | boolean | null | readonly PropValue[];
export type EventProps = { readonly [key: string]: PropValue };
/** Props type for events that carry no extra data. */
export type NoProps = Record<never, never>;

/**
 * One catalog entry. `kind` exists at runtime; `props` is a phantom field that
 * only carries the props type for the compiler (it is never set).
 */
export interface EventSpec<K extends EventKind, P extends EventProps> {
  readonly kind: K;
  readonly props?: P;
}

/** `spec<Props>()('click')`: curried so the kind is inferred while props are given explicitly. */
function spec<P extends EventProps = NoProps>() {
  return <K extends EventKind>(kind: K): EventSpec<K, P> => ({ kind });
}

/**
 * Every tracked event. Names follow `TML_<object>_<action>` in snake_case.
 * Adding an event here is the only way to make `track` accept it.
 */
export const ANALYTICS_CATALOG = {
  TML_event_list_view: spec<{ resultCount: number }>()('view'),
  TML_event_card_impression: spec<{ position: number }>()('impression'),
  TML_event_card_click: spec<{ position: number }>()('click'),
  /** `source`: how the detail was reached (a card in the main list, the similar list, or a link). */
  TML_event_detail_view: spec<{ source: 'list' | 'similar' | 'deep_link' }>()('view'),
  TML_event_share_click: spec()('click'),
  /** Never the raw query: free text can contain personal data. */
  TML_search_submit: spec<{ queryLength: number; resultCount: number }>()('click'),
  TML_filter_apply: spec<{
    cityIds: readonly number[];
    types: readonly string[];
    onlyAvailable: boolean;
    resultCount: number;
  }>()('click'),
  TML_sort_change: spec<{ sort: SortKey }>()('click'),
  /** `selected`: the chip's state after the tap. "all" is the chip that clears the status filter. */
  TML_status_chip_click: spec<{ status: EventStatus | 'all'; selected: boolean }>()('click'),
  TML_event_list_refresh: spec()('click'),
  /** Retry after a failed load, on whichever screen showed the error. */
  TML_retry_click: spec<{ screen: 'list' | 'detail' | 'similar' }>()('click'),
  /** Full event → "N other dinners in Madrid". Impression vs click measures whether people use it. */
  TML_full_event_suggestion_impression: spec<{ similarCount: number }>()('impression'),
  TML_full_event_suggestion_click: spec<{ similarCount: number }>()('click'),
  TML_similar_list_view: spec<{ resultCount: number }>()('view'),
} as const;
