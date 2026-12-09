import { DAY, HOUR, NOW, makeEvent } from '../__fixtures__/makeEvent';
import { countByStatus } from '../stats';

describe('countByStatus', () => {
  it('counts each derived status and the total', () => {
    const events = [
      makeEvent({ id: '1', startsAt: NOW + DAY }),
      makeEvent({ id: '2', startsAt: NOW + 2 * DAY }),
      makeEvent({ id: '3', startsAt: NOW - HOUR }),
      makeEvent({ id: '4', startsAt: NOW - DAY }),
      makeEvent({ id: '5', startsAt: NOW - DAY, cancelled: true }),
    ];
    expect(countByStatus(events, NOW)).toEqual({ upcoming: 2, live: 1, past: 1, cancelled: 1, total: 5 });
  });

  it('empty list → all zeros', () => {
    expect(countByStatus([], NOW)).toEqual({ upcoming: 0, live: 0, past: 0, cancelled: 0, total: 0 });
  });
});
