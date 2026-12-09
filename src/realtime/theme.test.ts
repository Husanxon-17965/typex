import { describe, expect, it } from 'vitest';
import { DEFAULT_THEME, parseTheme, restUrl } from './theme';
import { logoFile } from '../ui/theme';

describe('theme', () => {
  it('parses only known themes', () => {
    expect(parseTheme('classic')).toBe('classic');
    expect(parseTheme('brand')).toBe('brand');
    expect(parseTheme('pink')).toBeNull();
    expect(parseTheme(null)).toBeNull();
    expect(parseTheme(1)).toBeNull();
  });

  it('starts classic, so the new brand is never shown by accident', () => {
    expect(DEFAULT_THEME).toBe('classic');
  });

  it('builds REST addresses for production and the emulator', () => {
    expect(restUrl('https://typex-dayx-default-rtdb.firebaseio.com', 'theme')).toBe(
      'https://typex-dayx-default-rtdb.firebaseio.com/theme.json',
    );
    expect(restUrl('https://x.europe-west1.firebasedatabase.app/', 'theme')).toBe(
      'https://x.europe-west1.firebasedatabase.app/theme.json',
    );
    expect(restUrl('http://127.0.0.1:9000/?ns=demo-typex-default-rtdb', 'theme')).toBe(
      'http://127.0.0.1:9000/theme.json?ns=demo-typex-default-rtdb',
    );
  });

  it('picks the logo file per theme', () => {
    expect(logoFile('brand', true)).toBe('dayx-logo-alpha.png');
    expect(logoFile('classic', true)).toBe('dayx-logo-alpha-classic.png');
    expect(logoFile('brand', false)).toBe('dayx-logo.png');
    expect(logoFile('classic', false)).toBe('dayx-logo-classic.png');
  });
});
