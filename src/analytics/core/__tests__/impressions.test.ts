import { createImpressionDeduper } from '../impressions';

describe('createImpressionDeduper', () => {
  it('fires once per (name, event) until reset', () => {
    const deduper = createImpressionDeduper();
    expect(deduper.shouldFire('TML_event_card_impression', 'evt_1')).toBe(true);
    expect(deduper.shouldFire('TML_event_card_impression', 'evt_1')).toBe(false);
    expect(deduper.shouldFire('TML_event_card_impression', 'evt_1')).toBe(false);
    expect(deduper.shouldFire('TML_event_card_impression', 'evt_2')).toBe(true);

    deduper.reset();
    expect(deduper.shouldFire('TML_event_card_impression', 'evt_1')).toBe(true);
  });

  it('keeps separate dedupers independent', () => {
    const a = createImpressionDeduper();
    const b = createImpressionDeduper();
    a.shouldFire('TML_event_card_impression', 'evt_1');
    expect(b.shouldFire('TML_event_card_impression', 'evt_1')).toBe(true);
  });
});
