import { useEffect, useState } from 'react';

/**
 * Dynamic Desktop Keyboard & Gamepad Shortcut Corner Badge Resolver:
 * - On desktop (fine pointer / keyboard): displays crisp GBA pixel-art keycap badges in the
 *   bottom-right corner of BOTH bottom-right action wheel buttons AND top-right HUD buttons.
 * - When a game controller is connected (or used): automatically switches all badges to the
 *   matching controller glyph family (Xbox / PlayStation DualSense / Nintendo Switch Pro).
 * - On pure touch/mobile devices without keyboard or gamepad: cleanly hides shortcut badges.
 */

export type InputPromptMode = 'keyboard' | 'gamepad' | 'touch';
export type GamepadGlyphFamily = 'xbox' | 'playstation' | 'switch';

export type HudShortcutAction =
  | 'ball'
  | 'salvo'
  | 'quick_item'
  | 'whistle'
  | 'jump'
  | 'tactics'
  | 'care'
  | 'menu'
  | 'map'
  | 'tera';

export interface ShortcutBadgeSpec {
  label: string;
  mode: 'keyboard' | 'gamepad';
  family?: GamepadGlyphFamily;
  /** Optional accent color for PlayStation / Xbox / Switch face buttons */
  accent?: string;
}

export function detectGamepadFamily(gamepadId: string | null | undefined): GamepadGlyphFamily {
  const id = (gamepadId ?? '').toLowerCase();
  if (id.includes('xbox') || id.includes('xinput') || id.includes('045e')) {
    return 'xbox';
  }
  if (
    id.includes('nintendo') ||
    id.includes('switch') ||
    id.includes('joy-con') ||
    id.includes('pro controller') ||
    id.includes('057e')
  ) {
    return 'switch';
  }
  if (
    id.includes('dualsense') ||
    id.includes('dualshock') ||
    id.includes('playstation') ||
    id.includes('054c') ||
    id.includes('wireless controller')
  ) {
    return 'playstation';
  }
  return 'xbox';
}

const KEYBOARD_BADGES: Record<HudShortcutAction, string> = {
  ball: 'K',
  salvo: 'U',
  quick_item: 'H',
  whistle: 'J',
  jump: 'SPACE',
  tactics: 'Q',
  care: 'F',
  menu: 'ESC',
  map: 'M',
  tera: 'Y',
};

const GAMEPAD_BADGES: Record<GamepadGlyphFamily, Record<HudShortcutAction, { label: string; accent?: string }>> = {
  xbox: {
    jump: { label: 'A', accent: '#51cf66' },
    quick_item: { label: 'B', accent: '#ff6b6b' },
    ball: { label: 'X', accent: '#4dabf7' },
    whistle: { label: 'Y', accent: '#ffd43b' },
    map: { label: 'LB' },
    salvo: { label: 'RB' },
    tactics: { label: 'LT' },
    care: { label: 'RT' },
    menu: { label: 'MENU' },
    tera: { label: 'LS' },
  },
  playstation: {
    jump: { label: '✕', accent: '#74c0fc' },
    quick_item: { label: '○', accent: '#ff8787' },
    ball: { label: '□', accent: '#f783ac' },
    whistle: { label: '△', accent: '#69db7c' },
    map: { label: 'L1' },
    salvo: { label: 'R1' },
    tactics: { label: 'L2' },
    care: { label: 'R2' },
    menu: { label: 'OPT' },
    tera: { label: 'L3' },
  },
  switch: {
    jump: { label: 'B', accent: '#ffd43b' },
    quick_item: { label: 'A', accent: '#ff6b6b' },
    ball: { label: 'Y', accent: '#51cf66' },
    whistle: { label: 'X', accent: '#4dabf7' },
    map: { label: 'L' },
    salvo: { label: 'R' },
    tactics: { label: 'ZL' },
    care: { label: 'ZR' },
    menu: { label: '+' },
    tera: { label: 'L3' },
  },
};

export function resolveShortcutBadgeSpec(
  action: HudShortcutAction,
  mode: InputPromptMode,
  family: GamepadGlyphFamily = 'xbox',
): ShortcutBadgeSpec | null {
  if (mode === 'touch') return null;
  if (mode === 'gamepad') {
    const spec = GAMEPAD_BADGES[family]?.[action] ?? GAMEPAD_BADGES.xbox[action];
    return {
      label: spec.label,
      mode: 'gamepad',
      family,
      accent: spec.accent,
    };
  }
  return {
    label: KEYBOARD_BADGES[action],
    mode: 'keyboard',
  };
}

function getConnectedGamepad(): Gamepad | null {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return null;
  try {
    const pads = navigator.getGamepads();
    for (let i = 0; i < pads.length; i++) {
      const g = pads[i];
      if (g && g.connected) return g;
    }
  } catch {
    // ignore restricted sandbox access
  }
  return null;
}

function isCoarseTouchPrimaryDevice(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(pointer: fine)').matches;
}

/**
 * Live React hook tracking whether the user is playing with Keyboard, Gamepad (Xbox/PS/Switch), or Touch.
 * Switches immediately on gamepad connect/disconnect, gamepad button activity, keyboard press, or touch tap!
 */
export function useActiveInputPromptState(): {
  mode: InputPromptMode;
  family: GamepadGlyphFamily;
  gamepadName: string | null;
} {
  const [state, setState] = useState<{
    mode: InputPromptMode;
    family: GamepadGlyphFamily;
    gamepadName: string | null;
  }>(() => {
    const gp = getConnectedGamepad();
    if (gp) {
      return {
        mode: 'gamepad',
        family: detectGamepadFamily(gp.id),
        gamepadName: gp.id,
      };
    }
    return {
      mode: isCoarseTouchPrimaryDevice() ? 'touch' : 'keyboard',
      family: 'xbox',
      gamepadName: null,
    };
  });

  useEffect(() => {
    const syncGamepad = () => {
      const gp = getConnectedGamepad();
      if (gp) {
        setState({
          mode: 'gamepad',
          family: detectGamepadFamily(gp.id),
          gamepadName: gp.id,
        });
      } else {
        setState((prev) => ({
          mode: isCoarseTouchPrimaryDevice() ? 'touch' : 'keyboard',
          family: prev.family,
          gamepadName: null,
        }));
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      setState((prev) =>
        prev.mode === 'keyboard'
          ? prev
          : { ...prev, mode: 'keyboard' },
      );
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        setState((prev) =>
          prev.mode === 'touch' || prev.gamepadName !== null
            ? prev
            : { ...prev, mode: 'touch' },
        );
      } else if (e.pointerType === 'mouse' && !getConnectedGamepad()) {
        setState((prev) => (prev.mode === 'keyboard' ? prev : { ...prev, mode: 'keyboard' }));
      }
    };

    // Lightweight 1.2s poll to detect gamepad button presses switching back from keyboard -> gamepad seamlessly
    const pollTimer = window.setInterval(() => {
      const gp = getConnectedGamepad();
      if (!gp) {
        setState((prev) =>
          prev.mode === 'gamepad'
            ? { mode: isCoarseTouchPrimaryDevice() ? 'touch' : 'keyboard', family: prev.family, gamepadName: null }
            : prev,
        );
        return;
      }
      const anyPressed =
        gp.buttons.some((b) => b.pressed) ||
        gp.axes.some((a) => Math.abs(a) > 0.35);
      if (anyPressed) {
        setState((prev) =>
          prev.mode === 'gamepad' && prev.gamepadName === gp.id
            ? prev
            : { mode: 'gamepad', family: detectGamepadFamily(gp.id), gamepadName: gp.id },
        );
      }
    }, 600);

    window.addEventListener('gamepadconnected', syncGamepad);
    window.addEventListener('gamepaddisconnected', syncGamepad);
    window.addEventListener('keydown', onKeyDown, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => {
      window.clearInterval(pollTimer);
      window.removeEventListener('gamepadconnected', syncGamepad);
      window.removeEventListener('gamepaddisconnected', syncGamepad);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, []);

  return state;
}
