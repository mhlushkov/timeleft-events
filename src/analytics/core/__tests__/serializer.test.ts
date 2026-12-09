import { jsonSerializer } from '../serializer';
import type { AnyEnvelope } from '../types';

const batch: AnyEnvelope[] = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    name: 'TML_filter_apply',
    kind: 'click',
    elementId: 'filter_sheet',
    relatedEventId: null,
    timestamp: 1_765_281_600_000,
    props: { cityIds: [1, 2], types: ['dinner'], onlyAvailable: true, resultCount: 12 },
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    name: 'TML_event_card_impression',
    kind: 'impression',
    elementId: 'event_card',
    relatedEventId: 'evt_7',
    timestamp: 1_765_281_601_000,
    props: { position: 3 },
  },
];

describe('jsonSerializer', () => {
  it('round-trips a batch, keeping null relatedEventId', () => {
    const serialized = jsonSerializer.serialize(batch);
    expect(serialized.contentType).toBe('application/json');
    expect(serialized.count).toBe(2);
    expect(jsonSerializer.deserialize(serialized.body)).toEqual(batch);
    expect(serialized.body).toContain('"relatedEventId":null');
  });

  it('also decodes a binary body', () => {
    const { body } = jsonSerializer.serialize(batch);
    expect(jsonSerializer.deserialize(new TextEncoder().encode(body as string))).toEqual(batch);
  });

  it('handles an empty batch', () => {
    expect(jsonSerializer.deserialize(jsonSerializer.serialize([]).body)).toEqual([]);
  });
});
