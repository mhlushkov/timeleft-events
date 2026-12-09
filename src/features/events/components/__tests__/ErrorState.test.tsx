import { screen, userEvent } from '@testing-library/react-native';

import type { EventPropsOf } from '@/analytics/core';
import { renderWithClient } from '@/test-utils/render';

import { EventsPayloadError } from '../../api/fetchEvents';
import { ErrorState } from '../ErrorState';

type Screen = EventPropsOf<'TML_retry_click'>['screen'];

describe('ErrorState', () => {
  it.each<[string, unknown, string]>([
    [
      'a broken payload blames the server',
      new EventsPayloadError(new Error('bad json')),
      'Something went wrong on our side. Please try again later.',
    ],
    [
      'a network failure asks to check the connection',
      new TypeError('Network request failed'),
      'Check your connection and try again.',
    ],
  ])('%s', async (_, error, body) => {
    await renderWithClient(
      <ErrorState
        title="Couldn't load events"
        error={error}
        retryLabel="Retry loading events"
        onRetry={jest.fn()}
        screen="list"
      />,
    );

    expect(screen.getByText("Couldn't load events")).toBeOnTheScreen();
    expect(screen.getByText(body)).toBeOnTheScreen();
  });

  it.each<[Screen, string | null]>([
    ['list', null],
    ['detail', 'evt_1'],
    ['similar', null],
  ])('Retry on %s calls onRetry and tracks the retry with its screen', async (where, relatedEventId) => {
    const onRetry = jest.fn();
    const { analytics } = await renderWithClient(
      <ErrorState
        title="Couldn't load"
        error={new TypeError('Network request failed')}
        retryLabel="Retry loading"
        onRetry={onRetry}
        screen={where}
        relatedEventId={relatedEventId}
      />,
    );

    await userEvent.press(screen.getByRole('button', { name: 'Retry loading' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(analytics.pending().map((e) => [e.name, e.elementId, e.relatedEventId, e.props])).toEqual([
      ['TML_retry_click', 'error_retry', relatedEventId, { screen: where }],
    ]);
  });
});
