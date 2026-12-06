import { describe, expect, it } from 'vitest';
import {
  detectGamepadFamily,
  resolveShortcutBadgeSpec,
} from './inputPromptBadges';

describe('Desktop Keyboard & Gamepad Shortcut Corner Badges', () => {
  it('resolves keyboard keycap labels for both bottom-right wheel and top-right HUD buttons', () => {
    expect(resolveShortcutBadgeSpec('ball', 'keyboard')?.label).toBe('K');
    expect(resolveShortcutBadgeSpec('salvo', 'keyboard')?.label).toBe('U');
    expect(resolveShortcutBadgeSpec('quick_item', 'keyboard')?.label).toBe('H');
    expect(resolveShortcutBadgeSpec('whistle', 'keyboard')?.label).toBe('J');
    expect(resolveShortcutBadgeSpec('jump', 'keyboard')?.label).toBe('SPACE');
    expect(resolveShortcutBadgeSpec('tactics', 'keyboard')?.label).toBe('Q');
    expect(resolveShortcutBadgeSpec('care', 'keyboard')?.label).toBe('F');
    expect(resolveShortcutBadgeSpec('menu', 'keyboard')?.label).toBe('ESC');
    expect(resolveShortcutBadgeSpec('map', 'keyboard')?.label).toBe('M');
  });

  it('auto-detects Xbox, PlayStation DualSense & Nintendo Switch controller glyph families', () => {
    expect(detectGamepadFamily('Xbox Wireless Controller (STANDARD GAMEPAD)')).toBe('xbox');
    expect(detectGamepadFamily('DualSense Wireless Controller (Vendor: 054c)')).toBe('playstation');
    expect(detectGamepadFamily('Nintendo Switch Pro Controller (Vendor: 057e)')).toBe('switch');

    expect(resolveShortcutBadgeSpec('ball', 'gamepad', 'xbox')?.label).toBe('X');
    expect(resolveShortcutBadgeSpec('ball', 'gamepad', 'playstation')?.label).toBe('□');
    expect(resolveShortcutBadgeSpec('ball', 'gamepad', 'switch')?.label).toBe('Y');

    expect(resolveShortcutBadgeSpec('tactics', 'gamepad', 'xbox')?.label).toBe('LT');
    expect(resolveShortcutBadgeSpec('tactics', 'gamepad', 'playstation')?.label).toBe('L2');
    expect(resolveShortcutBadgeSpec('tactics', 'gamepad', 'switch')?.label).toBe('ZL');

    expect(resolveShortcutBadgeSpec('menu', 'gamepad', 'playstation')?.label).toBe('OPT');
    expect(resolveShortcutBadgeSpec('map', 'gamepad', 'switch')?.label).toBe('L');
  });

  it('cleanly hides shortcut badges on pure touch mode', () => {
    expect(resolveShortcutBadgeSpec('ball', 'touch')).toBeNull();
    expect(resolveShortcutBadgeSpec('menu', 'touch')).toBeNull();
  });
});
