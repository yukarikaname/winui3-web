#!/usr/bin/env python3
"""Generate tokens.css from the theme palette extracted from Microsoft's generic.xaml.

palette.txt is three tab-separated columns -- theme, key, #AARRGGBB -- produced by
flattening the Light and Default theme dictionaries of
dxaml/xcp/dxaml/themes/generic.xaml (the openwasdk repository does that with
scripts/palette.py).

The materials need four things per theme: the solid base colour (what Mica tints toward),
the acrylic tint and its opacity, and the layer colour behind acrylic panels.

Usage: tools/tokens.py [palette.txt] > src/tokens.css
"""
import sys

DEFAULT = '../openwasdk/crates/openxaml/src/theme/palette.txt'

# The keys WinUI's own material definitions use.
NEEDED = {
    'base': ['SolidBackgroundFillColorBase', 'SolidBackgroundFillColorBaseAlt'],
    'layer': ['SolidBackgroundFillColorTertiary', 'LayerFillColorDefault'],
    'acrylic': ['SystemControlAcrylicElementBrush', 'SystemControlAcrylicWindowBrush'],
    'acrylic_window': ['SystemControlAcrylicWindowBrush', 'SystemControlAcrylicElementBrush'],
    'text': ['TextFillColorPrimary'],
}

# Control-surface colours WinUI 3 uses for buttons, boxes and strokes.
CONTROL = {
    'control-fill-default': ['ControlFillColorDefault'],
    'control-fill-secondary': ['ControlFillColorSecondary'],
    'control-fill-tertiary': ['ControlFillColorTertiary'],
    'control-fill-disabled': ['ControlFillColorDisabled'],
    'control-strong-fill': ['ControlStrongFillColorDefault'],
    'control-stroke-default': ['ControlStrokeColorDefaultBrush'],
    'control-stroke-secondary': ['ControlStrokeColorSecondaryBrush'],
    'control-strong-stroke-default': ['ControlStrongStrokeColorDefault'],
    'text-primary': ['TextFillColorPrimary', 'SystemControlForegroundBaseHighBrush'],
    'text-secondary': ['TextFillColorSecondary', 'SystemControlForegroundBaseMediumBrush'],
    'text-disabled': ['TextFillColorDisabled', 'SystemControlDisabledBaseMediumLowBrush'],
    'text-on-accent': ['TextOnAccentFillColorPrimary'],
    'card-stroke': ['CardStrokeColorDefaultBrush'],
    'divider': ['DividerStrokeColorDefault'],
    'tooltip-background': ['ToolTipBackground'],
    'solid-tertiary': ['SolidBackgroundFillColorTertiary'],
    'surface-stroke': ['SurfaceStrokeColorDefault'],
    'surface-stroke-flyout': ['SurfaceStrokeColorFlyoutBrush'],
    # The Alt key, not ControlFillColorQuarternaryBrush: PersonPicture's ellipse reads
    # ControlAltFillColorQuarternary (PersonPicture_themeresources.xaml:9,22), and the two are
    # different colours -- #18000000/#12FFFFFF against #C2F3F3F3/#0FFFFFFF
    # (Common_themeresources_any.xaml:236,32 and 222,18).
    'control-alt-fill-quarternary': ['ControlAltFillColorQuarternaryBrush'],
    'caution': ['SystemFillColorCaution'],
    'caution-background': ['SystemFillColorCautionBackground'],
    'success': ['SystemFillColorSuccess'],
    'success-background': ['SystemFillColorSuccessBackground'],
    'attention-background': ['SystemFillColorAttentionBackground'],
    'critical': ['SystemFillColorCritical'],
    'critical-background': ['SystemFillColorCriticalBackground'],
    'subtle-fill-secondary': ['SubtleFillColorSecondary'],
    'subtle-fill-tertiary': ['SubtleFillColorTertiary'],
    'button-background': ['ButtonBackground'],
    'button-background-hover': ['ButtonBackgroundPointerOver'],
    'button-background-pressed': ['ButtonBackgroundPressed'],
    'button-background-disabled': ['ButtonBackgroundDisabled'],
    'button-foreground': ['ButtonForeground'],
    'button-foreground-hover': ['ButtonForegroundPointerOver'],
    'button-foreground-pressed': ['ButtonForegroundPressed'],
    'button-foreground-disabled': ['ButtonForegroundDisabled'],
    'accent-button-foreground': ['AccentButtonForeground'],
    'accent-button-foreground-hover': ['AccentButtonForegroundPointerOver'],
    'accent-button-foreground-pressed': ['AccentButtonForegroundPressed'],
    'accent-button-foreground-disabled': ['AccentButtonForegroundDisabled'],
}

# The system accent is chosen by Windows at runtime, so it is not in generic.xaml. These are
# the Windows 11 defaults for the stock blue; a host overrides --winui-accent to match its own.
ACCENT = {'light': '#FF0067C0', 'dark': '#FF4CC2FF'}

# ContentDialog's scrim. SmokeFillColorDefaultBrush is referenced by the dialog's theme file but is
# not defined in generic.xaml, so this is this library's value and marked as such.
SMOKE = {'light': '#4D000000', 'dark': '#4D000000'}

# AcrylicInAppFillColorDefaultBrush from AcrylicBrush_themeresources.xaml: the in-app acrylic
# tint is nearly white, and its coverage is TintLuminosityOpacity rather than TintOpacity.
ACRYLIC_INAPP = {
    'light': ('#FFFCFCFC', 0.0, 0.85, '#FFF9F9F9'),
    'dark': ('#FF2C2C2C', 0.15, 0.96, '#FF2C2C2C'),
}

# CardBackgroundFillColorDefault from Common_themeresources_any.xaml: 70% white in light,
# 5% white in dark. Cards are translucent so the Mica backdrop shows through them.
CARD_FILL = {'light': '#B3FFFFFF', 'dark': '#0DFFFFFF'}

# LayerFillColorDefault, the layer NavigationView paints behind its content, from the same
# file: 50% white in light, 30% #3A3A3A in dark.
LAYER_FILL = {'light': '#80FFFFFF', 'dark': '#4C3A3A3A'}

# WinUI's type ramp, in px. Sizes from controls/dev/CommonStyles/TextBlock_themeresources*.xaml
# and generic.xaml; the leading is the framework's line spacing for each step.
TYPE = {
    'caption': (12, 16),
    'body': (14, 20),
    'body-large': (18, 24),
    'subtitle': (20, 28),
    'title': (28, 36),
    'title-large': (40, 52),
    'display': (68, 92),
}


def load(path):
    table = {}
    with open(path, encoding='utf-8') as source:
        for line in source:
            fields = line.rstrip('\n').split('\t')
            if len(fields) != 3 or fields[0].startswith('#'):
                continue
            theme, key, value = fields
            table[(theme, key)] = value
    return table


def rgba(value, alpha):
    """#AARRGGBB -> css rgb()/rgba() in sRGB."""
    hex_value = value.lstrip('#')
    if len(hex_value) == 6:
        hex_value = 'FF' + hex_value
    a = int(hex_value[0:2], 16) / 255.0
    r = int(hex_value[2:4], 16)
    g = int(hex_value[4:6], 16)
    b = int(hex_value[6:8], 16)
    if alpha is not None:
        a *= alpha
    return f'rgba({r}, {g}, {b}, {a:.3f})'


def first(table, theme, names):
    for name in names:
        if (theme, name) in table:
            return table[(theme, name)]
    return None


def block(table, theme, selector):
    base = first(table, theme, NEEDED['base']) or '#FFF3F3F3'
    layer = first(table, theme, NEEDED['layer']) or base
    acrylic = first(table, theme, NEEDED['acrylic']) or base
    acrylic_window = first(table, theme, NEEDED['acrylic_window']) or acrylic
    text = first(table, theme, NEEDED['text']) or '#FF000000'
    control = []
    for name, keys in CONTROL.items():
        value = first(table, theme, keys)
        if value:
            control.append(f'  --winui-{name}: {rgba(value, None)};')
    lines = [
        f'{selector} {{',
        f'  --winui-accent: {rgba(ACCENT[theme], None)};',
        f'  --winui-card-fill: {rgba(CARD_FILL[theme], None)};',
        f'  --winui-layer-fill: {rgba(LAYER_FILL[theme], None)};',
        f'  --winui-smoke: {rgba(SMOKE[theme], None)};',
        f'  --winui-solid-base: {rgba(base, None)};',
        f'  /* Mica: the window backdrop, tinted toward the solid base colour. */',
        f'  --winui-mica-tint: {rgba(base, None)};',
        f'  --winui-mica-tint-opacity: 0.50;',
        f'  --winui-mica-alt-tint: {rgba(layer, None)};',
        f'  --winui-mica-alt-tint-opacity: 0.80;',
        f'  /* Acrylic: a tint over a blurred backdrop, with the framework\'s noise. */',
        f'  --winui-acrylic-tint: {rgba(acrylic, None)};',
        f'  --winui-acrylic-tint-opacity: 0.70;',
        f'  --winui-acrylic-window-tint: {rgba(acrylic_window, None)};',
        f'  --winui-acrylic-window-tint-opacity: 0.90;',
        f'  --winui-acrylic-inapp-tint: {rgba(ACRYLIC_INAPP[theme][0], None)};',
        f'  --winui-acrylic-inapp-tint-opacity: {ACRYLIC_INAPP[theme][1]:.2f};',
        f'  --winui-acrylic-inapp-luminosity: {ACRYLIC_INAPP[theme][2]:.2f};',
        f'  --winui-acrylic-inapp-fallback: {rgba(ACRYLIC_INAPP[theme][3], None)};',
        f'  --winui-acrylic-noise-opacity: 0.02;',
        f'  /* Blur radii: Mica is gentler than acrylic in WinUI. */',
        f'  --winui-mica-blur: 30px;',
        f'  --winui-mica-alt-blur: 30px;',
        f'  --winui-acrylic-blur: 30px;',
        f'  --winui-acrylic-window-blur: 60px;',
        f'  --winui-material-text: {rgba(text, None)};',
        '  /* Control surfaces. */',
        *control,
        '  /* Type ramp: size / leading, in px. */',
        *[f'  --winui-text-{name}: {size}px;\n  --winui-leading-{name}: {leading}px;'
          for name, (size, leading) in TYPE.items()],
        '}',
    ]
    return '\n'.join(lines)


def main():
    path = sys.argv[1] if len(sys.argv) > 1 else DEFAULT
    table = load(path)
    print(':root { color-scheme: light dark; }')
    print(':root[data-theme="light"] { color-scheme: light; }')
    print(':root[data-theme="dark"] { color-scheme: dark; }')
    print('@media (prefers-color-scheme: dark) {')
    print('  :root:not([data-theme="light"]) { color-scheme: dark; }')
    print('}')
    print()
    print('/* Generated by tools/tokens.py from the palette of Microsoft\'s generic.xaml. */')
    print('/* Do not edit: change the generator, then regenerate. */')
    print(block(table, 'light', ':root, :root[data-theme="light"]'))
    print()
    print('@media (prefers-color-scheme: dark) {')
    for line in block(table, 'dark', ':root:not([data-theme="light"])').splitlines():
        print('  ' + line)
    print('}')
    print()
    print('/* An explicit data-theme wins over the media query above. */')
    print(block(table, 'dark', ':root[data-theme="dark"]'))
    print()
    print(':root { color-scheme: light dark; }')


if __name__ == '__main__':
    main()
