import { makeEvent } from '../__fixtures__/makeEvent';
import { getSearchTokens, matchesSearch, maxTyposFor, prefixEditDistance, tokenMatches } from '../search';

const saoPaulo = makeEvent({
  type: 'dinner',
  zone: { id: 10, name: 'Vila Madalena' },
  city: { id: 10, name: 'São Paulo', country: 'Brazil', timeZone: 'America/Sao_Paulo' },
});
const zurich = makeEvent({
  type: 'drink',
  zone: { id: 20, name: 'Kreis 4' },
  city: { id: 20, name: 'Zürich', country: 'Switzerland', timeZone: 'Europe/Zurich' },
});

describe('matchesSearch', () => {
  it.each([
    // [query, event, expected]
    ['', saoPaulo, true],
    ['   ', saoPaulo, true],
    ['sao paulo', saoPaulo, true],
    ['SÃO PAULO', saoPaulo, true],
    ['paulo', saoPaulo, true],
    ['ZURICH', zurich, true],
    ['zür', zurich, true],
    ['dinr', saoPaulo, true], // typo → dinner
    ['dinner brazil', saoPaulo, true], // tokens across fields
    ['vila', saoPaulo, true], // zone
    ['switzerland', zurich, true], // country
    ['switzerlnd', zurich, true], // 1 typo, ≥ 8 chars
    ['swtzerlnd', zurich, true], // 2 typos, ≥ 8 chars
    ['dinner zurich', zurich, false], // every token must match
    ['run', saoPaulo, false],
    ['xao', saoPaulo, false], // < 4 chars: prefix only, no typos
    ['dnr', saoPaulo, false],
    ['paris', zurich, false],
  ])('%j on %s → %s', (query, event, expected) => {
    expect(matchesSearch(event, query)).toBe(expected);
  });
});

describe('maxTyposFor', () => {
  it.each([
    [1, 0],
    [3, 0],
    [4, 1],
    [7, 1],
    [8, 2],
    [12, 2],
  ])('length %i → %i', (len, expected) => {
    expect(maxTyposFor(len)).toBe(expected);
  });
});

describe('prefixEditDistance', () => {
  it('returns exact small distances', () => {
    expect(prefixEditDistance('dinn', 'dinner', 2)).toBe(0);
    expect(prefixEditDistance('dinr', 'dinner', 2)).toBe(1);
    expect(prefixEditDistance('dinenr', 'dinner', 2)).toBe(1);
    expect(prefixEditDistance('drnik', 'drink', 2)).toBe(1);
    expect(prefixEditDistance('', 'anything', 1)).toBe(0);
    expect(prefixEditDistance('abcd', 'wxyz', 1)).toBe(2); // early exit: max + 1
  });
});

describe('tokenMatches', () => {
  it('prefix always matches, typos only for long-enough tokens', () => {
    expect(tokenMatches('di', 'dinner')).toBe(true);
    expect(tokenMatches('dx', 'dinner')).toBe(false);
    expect(tokenMatches('dinr', 'dinner')).toBe(true);
    expect(tokenMatches('dnnr', 'dinner')).toBe(false); // 2 edits, budget is 1
    expect(tokenMatches('dinnr', 'dinner')).toBe(true);
    expect(tokenMatches('dxxr', 'dinner')).toBe(false);
  });
});

describe('getSearchTokens', () => {
  it('collects normalised, unique words from type, zone, city and country', () => {
    const event = makeEvent({
      type: 'brunch',
      zone: { id: 1, name: 'Paris Centre' },
      city: { id: 1, name: 'Paris', country: 'France', timeZone: 'Europe/Paris' },
    });
    expect(getSearchTokens(event)).toEqual(['brunch', 'paris', 'centre', 'france']);
  });

  it('is cached per event object', () => {
    expect(getSearchTokens(saoPaulo)).toBe(getSearchTokens(saoPaulo));
  });
});
