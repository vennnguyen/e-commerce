import { assertMessages, normalizeLocaleCode } from './i18n.constants';

describe('normalizeLocaleCode', () => {
  it.each([
    ['en', 'en'],
    [' EN ', 'en'],
    ['en-US', 'en'],
  ])('%s -> %s', (code, expected) => {
    expect(normalizeLocaleCode(code)).toBe(expected);
  });
});

describe('assertMessages', () => {
  it('accepts nested objects of strings', () => {
    expect(() =>
      assertMessages({ header: { home: 'Home', nav: { cart: '' } }, ok: 'OK' }),
    ).not.toThrow();
    expect(() => assertMessages({})).not.toThrow();
  });

  it.each([
    ['an array', { header: ['Home'] }],
    ['a number', { header: { count: 1 } }],
    ['null', { header: null }],
    ['a key with a dot', { 'header.home': 'Home' }],
    ['an empty key', { '': 'Home' }],
    ['__proto__', JSON.parse('{"__proto__": {"polluted": "yes"}}')],
  ])('refuses %s', (_name, value) => {
    expect(() => assertMessages(value)).toThrow();
  });

  it('refuses very deep objects', () => {
    let value: object = { leaf: 'x' };
    for (let i = 0; i < 20; i++) value = { level: value };
    expect(() => assertMessages(value)).toThrow('lồng quá nhiều cấp');
  });
});
