# UI Color System

## Rule

Page UI design should use Radix UI Colors and its 12-step usage model as the default color decision system. This reduces subjective color picking and keeps light/dark surfaces predictable.

This rule does not require adding a dependency by default. When color work reaches code, map colors into semantic tokens in `src/styles/global.css`, then consume those tokens from Tailwind/shadcn components.

## Radix Scale Usage

```text
1  app background
2  subtle background
3  default UI element background
4  hovered UI element background
5  active/selected UI element background
6  subtle border or separator
7  interactive border and normal focus ring
8  stronger border, hover border, emphasized focus ring
9  solid accent background
10 hovered solid accent background
11 low-contrast text
12 high-contrast text
```

## Token Guidance

- Choose one neutral gray scale and one primary accent scale first; add semantic scales such as success, warning, and danger only when needed.
- Avoid multiple competing saturated accent colors on the same screen.
- Name tokens by purpose: `--app-bg`, `--surface-subtle`, `--surface-hover`, `--border-muted`, `--accent-solid`, `--text-muted`, `--text-strong`.
- Do not scatter raw color values through business components.
- Light and dark modes should use the same semantic token names mapped to Radix light/dark scales.
- For overlays, hover veils, selection, and focus halos, prefer Radix alpha scales over ad hoc `rgba()`.
- Keep the product style restrained: color should serve hierarchy, state, and readability, not decorative noise.
