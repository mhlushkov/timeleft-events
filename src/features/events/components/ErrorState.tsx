import type { EventPropsOf } from '@/analytics/core';
import { useThemeColors } from '@/components/Themed';

import { EventsPayloadError } from '../api/fetchEvents';
import { StateView } from './StateView';

interface ErrorStateProps {
  title: string;
  /** The query error: a broken payload reads differently from a network failure. */
  error: unknown;
  /** Screen reader label of the Retry button, e.g. "Retry loading events". */
  retryLabel: string;
  onRetry: () => void;
  /** Where the error showed, sent with `TML_retry_click`. */
  screen: EventPropsOf<'TML_retry_click'>['screen'];
  relatedEventId?: string | null;
}

/** A failed load with nothing cached to show (docs/design.md §6): one look, copy and tracked Retry on every screen. */
export function ErrorState({ title, error, retryLabel, onRetry, screen, relatedEventId = null }: ErrorStateProps) {
  const c = useThemeColors();
  // Icon and copy come from the same check, so a broken payload never shows a no-wifi glyph.
  const isPayload = error instanceof EventsPayloadError;
  return (
    <StateView
      icon={{
        name: isPayload ? 'exclamationmark.triangle' : 'wifi.slash',
        fallback: isPayload ? 'error-outline' : 'wifi-off',
        color: c.cancelled,
        background: c.cancelledSoft,
      }}
      title={title}
      body={
        isPayload ? 'Something went wrong on our side. Please try again later.' : 'Check your connection and try again.'
      }
      action={{
        label: 'Retry',
        accessibilityLabel: retryLabel,
        onPress: onRetry,
        analytics: { name: 'TML_retry_click', elementId: 'error_retry', relatedEventId, props: { screen } },
      }}
    />
  );
}
