import { describe, expect, it } from 'vitest';
import { defaultSave } from '../src/engine/storage';
import { duplicate, findTheme } from '../src/game/themes';
import { LEVELS } from '../src/levels';
import { howToScreen, ORIGINAL_URL, themesScreen, titleScreen } from '../src/ui/screens';

describe('screens', () => {
  it('credits the original World’s Hardest Game on the title and how-to screens', () => {
    for (const html of [titleScreen(defaultSave(), LEVELS), howToScreen()]) {
      expect(html).toContain(`href="${ORIGINAL_URL}"`);
      expect(html).toContain('World’s Hardest Game');
      expect(html).toContain('Snubby Land');
    }
    expect(titleScreen(defaultSave(), LEVELS)).toContain('Neo<span>WHG</span>');
  });

  it('groups the built-in themes by look', () => {
    const html = themesScreen(defaultSave());
    for (const look of ['Flat', 'Neon', 'Pixel', 'Blueprint']) expect(html).toContain(`<p class="theme-group">${look}</p>`);
    expect(html.indexOf('>OG<')).toBeLessThan(html.indexOf('>Neon<'));
  });

  it('lets a custom theme switch looks, with labels and switches for that look', () => {
    const save = defaultSave();
    const flat = duplicate(findTheme('og', []), []);
    save.customThemes.push(flat);
    save.settings.theme = flat.id;
    const html = themesScreen(save);
    expect(html).toContain('<option value="flat" selected>');
    expect(html).toContain('Checker');
    expect(html).not.toContain('data-theme-glow');

    save.customThemes[0] = { ...flat, look: 'neon' };
    const neon = themesScreen(save);
    expect(neon).toContain('<option value="neon" selected>');
    expect(neon).toContain('Grid');
    expect(neon).toContain('data-theme-glow');
  });
});
