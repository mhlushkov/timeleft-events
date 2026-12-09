import type { ANALYTICS_CATALOG, EventKind } from './catalog';

type Catalog = typeof ANALYTICS_CATALOG;

export type EventName = keyof Catalog;
export type EventKindOf<N extends EventName> = Catalog[N]['kind'];
export type EventPropsOf<N extends EventName> = NonNullable<Catalog[N]['props']>;

type NamesOfKind<K extends EventKind> = { [N in EventName]: EventKindOf<N> extends K ? N : never }[EventName];
export type ClickEventName = NamesOfKind<'click'>;
export type ImpressionEventName = NamesOfKind<'impression'>;
export type ViewEventName = NamesOfKind<'view'>;

/** What gets queued and sent. One envelope per tracked event. */
export interface AnalyticsEnvelope<N extends EventName = EventName> {
  /** UUID, for server-side dedupe of retried batches. */
  readonly id: string;
  readonly name: N;
  readonly kind: EventKindOf<N>;
  /** Stable id of the UI element that produced the event, e.g. "event_card". */
  readonly elementId: string;
  /** The dining event this relates to, or explicitly null. */
  readonly relatedEventId: string | null;
  /** Epoch milliseconds when tracked. */
  readonly timestamp: number;
  readonly props: EventPropsOf<N>;
}

/** Union of every concrete envelope (discriminated by `name`). */
export type AnyEnvelope = { [N in EventName]: AnalyticsEnvelope<N> }[EventName];

/** Props are optional only for events whose catalog entry has none. */
type PropsField<N extends EventName> = keyof EventPropsOf<N> extends never
  ? { readonly props?: EventPropsOf<N> }
  : { readonly props: EventPropsOf<N> };

/** Argument of `track`. `relatedEventId` is required: pass null when there is none. */
export type TrackInput<N extends EventName> = {
  readonly name: N;
  readonly elementId: string;
  readonly relatedEventId: string | null;
} & PropsField<N>;
