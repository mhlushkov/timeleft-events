import { getAvailability, hasSpotsLeft } from '../availability';
import { makeEvent } from '../__fixtures__/makeEvent';

describe('getAvailability', () => {
  it.each([
    // [booked, capacity, spotsLeft, fillRatio, label]
    [0, 10, 10, 0, 'available'],
    [7, 10, 3, 0.7, 'almostFull'], // ≤ 3 spots
    [8, 20, 12, 0.4, 'available'],
    [16, 20, 4, 0.8, 'almostFull'], // ≥ 80%
    [15, 20, 5, 0.75, 'available'],
    [10, 10, 0, 1, 'full'],
    [12, 10, 0, 1, 'full'], // over-booked: clamped defensively
    [0, 0, 0, 1, 'full'], // zero capacity
    [-2, 10, 10, 0, 'available'], // negative: clamped
  ] as const)('booked %i / capacity %i', (booked, capacity, spotsLeft, fillRatio, label) => {
    expect(getAvailability(makeEvent({ booked, capacity }))).toEqual({ spotsLeft, fillRatio, label });
  });

  it('null booked → unknown', () => {
    expect(getAvailability(makeEvent({ booked: null, capacity: 10 }))).toEqual({
      spotsLeft: null,
      fillRatio: null,
      label: 'unknown',
    });
  });
});

describe('hasSpotsLeft', () => {
  it.each([
    [2, 6, true],
    [6, 6, false],
    [null, 6, false],
  ])('booked %p / %i → %s', (booked, capacity, expected) => {
    expect(hasSpotsLeft(makeEvent({ booked, capacity }))).toBe(expected);
  });
});
