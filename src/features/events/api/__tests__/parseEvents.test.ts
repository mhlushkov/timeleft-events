import { parseEvents } from '../parseEvents';

/** A valid raw record shaped like the real API; override fields per case. */
function raw(overrides: Record<string, unknown> = {}) {
  return {
    id: 'evt_1',
    type: 'dinner',
    date: '2026-12-30T16:30:00Z',
    zone: {
      id: 1,
      name: '11th',
      city: { id: 1, name: 'Paris', country: { id: 1, name: 'France' } },
    },
    booked: 40,
    capacity: 50,
    status: 'upcoming',
    ...overrides,
  };
}

describe('parseEvents', () => {
  it('maps a valid record to a DiningEvent', () => {
    expect(parseEvents([raw()])).toEqual({
      dropped: 0,
      events: [
        {
          id: 'evt_1',
          type: 'dinner',
          startsAt: Date.UTC(2026, 11, 30, 16, 30),
          zone: { id: 1, name: '11th' },
          city: { id: 1, name: 'Paris', country: 'France', timeZone: 'Europe/Paris' },
          booked: 40,
          capacity: 50,
          cancelled: false,
        },
      ],
    });
  });

  it.each([
    ['missing date', { date: null }],
    ['unparseable date', { date: 'next tuesday' }],
    ['missing zone', { zone: null }],
    ['missing city', { zone: { id: 10, name: 'Malasaña', city: null } }],
    ['blank id', { id: '  ' }],
    ['negative capacity', { capacity: -1 }],
  ])('drops a record with %s', (_case, overrides) => {
    expect(parseEvents([raw(overrides)])).toEqual({ events: [], dropped: 1 });
  });

  it.each([
    ['DRINK', 'drink'],
    [' drink ', 'drink'],
    ['run ', 'run'],
    ['Dinner', 'dinner'],
    ['brunch', 'brunch'],
    ['', 'other'],
    ['   ', 'other'],
    [null, 'other'],
    [undefined, 'other'],
  ])('normalises type %p to %p', (type, expected) => {
    expect(parseEvents([raw({ type })]).events[0]?.type).toBe(expected);
  });

  it.each([
    ['cancelled', true],
    [' Cancelled ', true],
    ['upcoming', false],
    ['past', false],
    [null, false],
    [undefined, false],
  ])('reads server status %p as cancelled=%p', (status, cancelled) => {
    expect(parseEvents([raw({ status })]).events[0]?.cancelled).toBe(cancelled);
  });

  it('keeps an event whose status field is absent', () => {
    const { status: _omitted, ...withoutStatus } = raw();
    expect(parseEvents([withoutStatus]).events).toHaveLength(1);
  });

  it.each([
    ['over-booked', { booked: 16, capacity: 12 }, 12],
    ['zero capacity', { booked: 0, capacity: 0 }, 0],
    ['unknown bookings', { booked: null }, null],
    ['missing bookings', { booked: undefined }, null],
    ['negative bookings', { booked: -1 }, null],
    ['string bookings', { booked: '4' }, null],
    ['fractional bookings', { booked: 2.5 }, null],
  ])('handles %s', (_case, overrides, expectedBooked) => {
    expect(parseEvents([raw(overrides)]).events[0]?.booked).toBe(expectedBooked);
  });

  it('lets a valid duplicate win when the first record with that id is invalid', () => {
    const result = parseEvents([raw({ date: null, booked: 1 }), raw({ booked: 2 })]);
    expect(result.events.map((e) => e.booked)).toEqual([2]);
    expect(result.dropped).toBe(1);
  });

  it('dedupes by id, keeping the first record', () => {
    const result = parseEvents([raw({ booked: 1 }), raw({ booked: 2 })]);
    expect(result.events.map((e) => e.booked)).toEqual([1]);
    expect(result.dropped).toBe(1);
  });

  it('keeps valid records around invalid ones, in API order', () => {
    const result = parseEvents([raw({ id: 'a' }), raw({ id: 'b', zone: null }), raw({ id: 'c' })]);
    expect(result.events.map((e) => e.id)).toEqual(['a', 'c']);
    expect(result.dropped).toBe(1);
  });

  it('repairs a blank zone name from another record with the same zone id', () => {
    const blank = { id: 1, name: '', city: { id: 1, name: 'Paris', country: { id: 1, name: 'France' } } };
    const result = parseEvents([raw({ id: 'a', zone: blank }), raw({ id: 'b' })]);
    expect(result.events.map((e) => e.zone.name)).toEqual(['11th', '11th']);
    expect(result.dropped).toBe(0);
  });

  it('drops a blank zone name that cannot be repaired', () => {
    const blank = { id: 77, name: ' ', city: { id: 1, name: 'Paris', country: { id: 1, name: 'France' } } };
    expect(parseEvents([raw({ zone: blank })])).toEqual({ events: [], dropped: 1 });
  });

  it('falls back to the device time zone for an unknown city', () => {
    const zone = { id: 99, name: 'Centro', city: { id: 99, name: 'Atlantis', country: { id: 9, name: 'Sea' } } };
    expect(parseEvents([raw({ zone })]).events[0]?.city.timeZone).toBeNull();
  });

  it('throws when the payload is not a list', () => {
    expect(() => parseEvents({ events: [] })).toThrow();
  });
});
