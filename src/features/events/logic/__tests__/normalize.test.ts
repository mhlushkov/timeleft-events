import { normalizeText, tokenize } from '../normalize';

describe('normalizeText', () => {
  it.each([
    ['São Paulo', 'sao paulo'],
    ['ZÜRICH', 'zurich'],
    ['Kraków', 'krakow'],
    ['Málaga', 'malaga'],
    ['  Le   Marais\t\n', 'le marais'],
    [' DRINK ', 'drink'],
    ['', ''],
    ['Zürich', 'zurich'], // already decomposed input
  ])('%j → %j', (input, expected) => {
    expect(normalizeText(input)).toBe(expected);
  });
});

describe('tokenize', () => {
  it.each([
    ['São Paulo', ['sao', 'paulo']],
    ['Saint-Germain-des-Prés', ['saint', 'germain', 'des', 'pres']],
    ["Shoreditch, London", ['shoreditch', 'london']],
    ['   ', []],
  ])('%j → %j', (input, expected) => {
    expect(tokenize(input)).toEqual(expected);
  });
});
