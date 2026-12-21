import { afterAll, beforeAll, describe, expect, test } from 'vitest';

import {
  convertFontWeightTokenToCSS,
  convertSubfamilyToFontStyle,
  convertSubfamilyToFontWeight,
  convertTypographyTokenToCSS,
  easingCurveSvg,
  easingDisplayValue,
  getFormattedColor,
  measureValueToReadableUnit,
  referenceBadgeTooltip,
} from '../typescript/src/doc_functionality/tokens';
import { fastRenderTokenStackToHtml } from '../typescript/src/doc_functionality/renderers';

// The stack fast path reads `Pulsar.exportConfiguration.useFastRenderersTokens` at runtime.
beforeAll(() => {
  (globalThis as any).Pulsar = {
    exportConfiguration: { useFastRenderersTokens: true },
  };
});

afterAll(() => {
  delete (globalThis as any).Pulsar;
});

describe('typography font subfamilies', () => {
  test.each([
    ['Regular', '400', 'normal'],
    ['Medium', '500', 'normal'],
    ['Bold Italic', '700', 'italic'],
    ['BoldItalic', '700', 'italic'],
    ['Semi Bold Italic', '600', 'italic'],
    ['Demi Bold', '600', 'normal'],
    ['Ultra Bold', '800', 'normal'],
    ['Heavy Oblique', '900', 'oblique'],
    ['Ultra Light', '200', 'normal'],
    ['Book', '400', 'normal'],
    ['Extra Black', '950', 'normal'],
    ['Italic', '400', 'italic'],
    ['100 Thin', '100', 'normal'],
    ['700italic', '700', 'italic'],
    ['350.5', '350.5', 'normal'],
    ['85 Heavy', '900', 'normal'],
    ['45 Book', '400', 'normal'],
    ['55 Roman', '400', 'normal'],
    ['Semi Light', '350', 'normal'],
    ['SemiboldIt', '600', 'italic'],
    ['It', '400', 'italic'],
    ['粗体', '400', 'normal'],
    ['56 Italic', '400', 'italic'],
    ['350 Book', '350', 'normal'],
    ['Demi', '600', 'normal'],
    ['Constructor', '400', 'normal'],
    ['Bold; position: fixed', '400', 'normal'],
  ])('converts %s to weight %s and style %s', (subfamily, weight, style) => {
    expect(convertSubfamilyToFontWeight(subfamily)).toBe(weight);
    expect(convertSubfamilyToFontStyle(subfamily)).toBe(style);
  });

  test('converts font weight token CSS for compound subfamilies', () => {
    expect(convertFontWeightTokenToCSS('Medium Italic')).toBe(
      'font-weight: 500; font-style: italic',
    );
  });

  test('adds explicit font style to typography token CSS', () => {
    const css = convertTypographyTokenToCSS({
      value: {
        fontFamily: { text: 'Inter' },
        fontWeight: { text: 'Bold Italic' },
        fontSize: { measure: 16, unit: 'Pixels' },
        textDecoration: { value: 'Underline' },
        textCase: { value: 'Original' },
      },
    } as any);

    expect(css).toContain('font-weight: 700');
    expect(css).toContain('font-style: italic');
    expect(css).toContain('text-decoration: underline');
  });
});

// ----- builders mirroring the SDK 2.6 color value shapes ---------------------

const blueGroup = { name: 'blue' };
const blue500 = { id: 'blue-500', name: '500', parent: blueGroup };
const accent = { id: 'accent', name: 'accent', parent: null };

const rgb = { r: 51, g: 102, b: 255 };
const opacity = (measure: number) => ({ measure, unit: 'Raw' });

const colorToken = (name: string, value: any) => ({
  id: name,
  name,
  tokenType: 'Color',
  value,
});

const plainColor = (measure = 1) => ({
  color: { ...rgb },
  opacity: opacity(measure),
});

// A color that references another color for its color part, with its own opacity
const ownOpacity = (measure: number, source: any = blue500) => ({
  color: { ...rgb, referencedTokenId: source.id, referencedToken: source },
  opacity: opacity(measure),
  referencedTokenId: null,
});

// A plain reference: the target's value, with the target's color reference copied over
const plainReferenceTo = (target: any, targetValue: any) => ({
  ...targetValue,
  referencedTokenId: target.id,
  referencedToken: target,
});

const faded = { id: 'accent-faded', name: 'accent-faded', parent: null };
const opacityDisabled = {
  id: 'opacity-disabled',
  name: 'opacity-disabled',
  parent: null,
};
const opacity50 = { id: 'opacity-50', name: '50', parent: { name: 'opacity' } };

// An opacity part that references an Opacity (or Dimension) token
const referencedOpacity = (source: any) => ({
  ...opacity(0.4),
  referencedTokenId: source.id,
  referencedToken: source,
});

// A color that references a color for its color part and a token for its opacity
const bothParts = () => ({
  ...ownOpacity(0.4),
  opacity: referencedOpacity(opacityDisabled),
});

describe('measureValueToReadableUnit', () => {
  test.each(['Figma', 'FigmaVariablesPlugin'])(
    'rounds a %s millisecond timing value',
    (sourceType) => {
      const figmaDuration = {
        origin: { sourceType, id: 'VariableID:1:2', name: 'Fast' },
      };

      expect(
        measureValueToReadableUnit(
          { unit: 'Ms', measure: 201.5, referencedTokenId: null } as any,
          figmaDuration as any,
        ),
      ).toBe('202ms');
    },
  );

  test('preserves decimal timing values created in Supernova', () => {
    const supernovaDuration = {
      origin: { sourceType: 'Supernova', id: null, name: null },
    };

    expect(
      measureValueToReadableUnit(
        { unit: 'Ms', measure: 201.5, referencedTokenId: null } as any,
        supernovaDuration as any,
      ),
    ).toBe('201.5ms');
  });

  test('preserves timing decimals when no token origin is available', () => {
    expect(
      measureValueToReadableUnit({
        unit: 'Ms',
        measure: 201.5,
        referencedTokenId: null,
      } as any),
    ).toBe('201.5ms');
  });

  test('uses the selected theme override origin instead of the base Figma origin', () => {
    const token = {
      id: 'fast',
      origin: { sourceType: 'Figma', id: 'VariableID:1:2', name: 'Fast' },
    };
    const themes = [
      {
        overriddenTokens: [
          {
            id: 'fast',
            origin: { sourceType: 'Supernova', id: null, name: null },
          },
        ],
      },
    ];

    expect(
      measureValueToReadableUnit(
        { unit: 'Ms', measure: 201.5, referencedTokenId: null } as any,
        token as any,
        themes,
      ),
    ).toBe('201.5ms');
  });

  test.each(['Supernova', 'Figma'])(
    'keeps decimals on a %s alias when a theme overrides its Figma target with a Supernova value',
    (aliasSourceType) => {
      const figmaDuration = {
        id: 'figma-fast',
        origin: { sourceType: 'Figma', id: 'VariableID:1:2', name: 'Fast' },
        value: { unit: 'Ms', measure: 201.5, referencedTokenId: null },
      };
      const alias = {
        id: 'alias-fast',
        origin: { sourceType: aliasSourceType, id: null, name: null },
        value: {
          unit: 'Ms',
          measure: 175.5,
          referencedTokenId: figmaDuration.id,
          referencedToken: figmaDuration,
        },
      };
      const themes = [
        {
          overriddenTokens: [
            {
              id: figmaDuration.id,
              origin: { sourceType: 'Supernova', id: null, name: null },
              value: { unit: 'Ms', measure: 175.5, referencedTokenId: null },
            },
          ],
        },
      ];

      expect(
        measureValueToReadableUnit(alias.value as any, alias as any, themes),
      ).toBe('175.5ms');
    },
  );

  test('keeps decimals on a Supernova alias whose Figma target references a missing token, as Cloud does', () => {
    const figmaDuration = {
      id: 'figma-fast',
      origin: { sourceType: 'Figma', id: 'VariableID:1:2', name: 'Fast' },
      value: { unit: 'Ms', measure: 201.5, referencedTokenId: 'missing' },
    };
    const supernovaAlias = {
      id: 'alias-fast',
      origin: { sourceType: 'Supernova', id: null, name: null },
      value: {
        unit: 'Ms',
        measure: 201.5,
        referencedTokenId: figmaDuration.id,
        referencedToken: figmaDuration,
      },
    };

    expect(
      measureValueToReadableUnit(
        supernovaAlias.value as any,
        supernovaAlias as any,
      ),
    ).toBe('201.5ms');
  });

  test('rounds Supernova aliases of Figma duration values', () => {
    const figmaDuration = {
      id: 'figma-fast',
      origin: { sourceType: 'Figma', id: 'VariableID:1:2', name: 'Fast' },
      value: {
        unit: 'Ms',
        measure: 201.5,
        referencedTokenId: null,
      },
    };
    const supernovaAlias = {
      id: 'alias-fast',
      origin: { sourceType: 'Supernova', id: null, name: null },
      value: {
        unit: 'Ms',
        measure: 201.5,
        referencedTokenId: figmaDuration.id,
        referencedToken: figmaDuration,
      },
    };

    expect(
      measureValueToReadableUnit(
        supernovaAlias.value as any,
        supernovaAlias as any,
      ),
    ).toBe('202ms');
  });

  test('stops following cyclic Supernova aliases', () => {
    const firstAlias: any = {
      id: 'first',
      origin: { sourceType: 'Supernova', id: null, name: null },
      value: { unit: 'Ms', measure: 201.5, referencedTokenId: 'second' },
    };
    const secondAlias: any = {
      id: 'second',
      origin: { sourceType: 'Supernova', id: null, name: null },
      value: {
        unit: 'Ms',
        measure: 201.5,
        referencedTokenId: 'first',
        referencedToken: firstAlias,
      },
    };
    firstAlias.value.referencedToken = secondAlias;

    expect(measureValueToReadableUnit(firstAlias.value, firstAlias)).toBe(
      '201.5ms',
    );
  });
});

describe('getFormattedColor', () => {
  test('own opacity shows a one-decimal percent', () => {
    expect(getFormattedColor(ownOpacity(0.256) as any)).toBe(
      'rgba(51,102,255,25.6%)',
    );
    expect(getFormattedColor(ownOpacity(0.3333) as any)).toBe(
      'rgba(51,102,255,33.3%)',
    );
    expect(getFormattedColor(ownOpacity(0.0005) as any)).toBe(
      'rgba(51,102,255,0.1%)',
    );
    expect(getFormattedColor(ownOpacity(0.9995) as any)).toBe(
      'rgba(51,102,255,100%)',
    );
    expect(getFormattedColor(ownOpacity(0) as any)).toBe('rgba(51,102,255,0%)');
  });

  test('own opacity of 1 stays hex', () => {
    expect(getFormattedColor(ownOpacity(1) as any)).toBe('#3366ff');
  });

  test('plain reference to a color with its own opacity shows the percent', () => {
    expect(
      getFormattedColor(plainReferenceTo(faded, ownOpacity(0.256)) as any),
    ).toBe('rgba(51,102,255,25.6%)');
  });

  test('see-through colors with no own opacity or Opacity token show the percent, opaque ones stay hex', () => {
    expect(getFormattedColor(plainColor() as any)).toBe('#3366ff');
    expect(getFormattedColor(plainColor(0.256) as any)).toBe(
      'rgba(51,102,255,25.6%)',
    );
    expect(
      getFormattedColor(plainReferenceTo(accent, plainColor(0.256)) as any),
    ).toBe('rgba(51,102,255,25.6%)');
  });

  test('hex color whose opacity references an Opacity token shows the percent', () => {
    const value = {
      color: { ...rgb },
      opacity: { ...opacity(0.256), referencedTokenId: 'opacity-26' },
    };
    expect(getFormattedColor(value as any)).toBe('rgba(51,102,255,25.6%)');
  });

  test("a shadow's own opacity keeps a 0–1 alpha, not a percent", () => {
    const value = plainReferenceTo(faded, ownOpacity(0.256));
    expect(getFormattedColor(value as any, true, opacity(0.2) as any)).toBe(
      'rgba(51,102,255,0.2)',
    );
  });
});

describe('referenceBadgeTooltip', () => {
  test('color and opacity references show on separate lines', () => {
    expect(
      referenceBadgeTooltip(colorToken('accent-disabled', bothParts())),
    ).toBe('Color: blue 500\nOpacity: opacity-disabled');
  });

  test('own opacity names its source color, with the group for short names', () => {
    expect(
      referenceBadgeTooltip(colorToken('accent-faded', ownOpacity(0.256))),
    ).toBe('Color: blue 500');
    expect(
      referenceBadgeTooltip(colorToken('brand-faded', ownOpacity(0.3, accent))),
    ).toBe('Color: accent');
  });

  test('a raw color with an opacity reference names only its opacity', () => {
    const value = { color: { ...rgb }, opacity: referencedOpacity(opacity50) };
    expect(referenceBadgeTooltip(colorToken('raw', value))).toBe(
      'Opacity: opacity 50',
    );
  });

  test('plain reference names its direct target, not the parts copied from that target', () => {
    expect(
      referenceBadgeTooltip(
        colorToken('ref', plainReferenceTo(faded, ownOpacity(0.256))),
      ),
    ).toBe('Referenced token: accent-faded');
    expect(
      referenceBadgeTooltip(
        colorToken('ref', plainReferenceTo(accent, bothParts())),
      ),
    ).toBe('Referenced token: accent');
  });

  test('a part whose referenced token no longer exists drops only its own line', () => {
    const lostColor = bothParts();
    lostColor.color.referencedToken = undefined as any;
    expect(referenceBadgeTooltip(colorToken('a', lostColor))).toBe(
      'Opacity: opacity-disabled',
    );
    const lostOpacity = bothParts();
    lostOpacity.opacity.referencedToken = undefined as any;
    expect(referenceBadgeTooltip(colorToken('b', lostOpacity))).toBe(
      'Color: blue 500',
    );
  });

  test('names are HTML-escaped for the title attribute', () => {
    const odd = { id: 'odd', name: 'a<b & "c"', parent: null };
    expect(
      referenceBadgeTooltip(
        colorToken('ref', plainReferenceTo(odd, plainColor())),
      ),
    ).toBe('Referenced token: a&lt;b &amp; &quot;c&quot;');
  });

  test('no badge without a resolved source', () => {
    expect(
      referenceBadgeTooltip(colorToken('plain', plainColor(0.256))),
    ).toBeNull();
    const lostTarget = {
      ...plainReferenceTo(faded, bothParts()),
      referencedToken: null,
    };
    expect(referenceBadgeTooltip(colorToken('ref', lostTarget))).toBeNull();
    const lostSource = ownOpacity(0.256);
    lostSource.color.referencedToken = undefined as any;
    expect(referenceBadgeTooltip(colorToken('faded', lostSource))).toBeNull();
  });

  test('only Color tokens get part lines', () => {
    expect(
      referenceBadgeTooltip({
        name: 'border',
        tokenType: 'Border',
        value: bothParts(),
      }),
    ).toBeNull();
  });
});

describe('referenceBadgeTooltip for a library that was not imported', () => {
  // A token whose value is plain because its reference points to a Figma library that was not imported
  const remoteOrigin = (referenceOriginName?: string) => ({
    referenceOriginId: 'VariableID:54f5d5/2035:3',
    referenceOriginRemote: true,
    referenceOriginName,
  });
  const duration = (origin: any) => ({
    id: 'fast-remote-ref',
    name: 'Fast remote ref',
    tokenType: 'Duration',
    value: { unit: 'Ms', measure: 101, referencedTokenId: null },
    origin,
  });
  const remotePart = (referenceOriginName?: string) => ({
    referenceOriginId: 'VariableID:7bb08c/5911:26',
    referenceOriginRemote: true,
    referenceResolutionFailed: true,
    referenceOriginName,
  });
  const themeOverriding = (token: any, origin: any) => ({
    overriddenTokens: [{ id: token.id, origin }],
  });

  test('a reference to a library that was not imported shows "was not imported" and the reference name', () => {
    expect(referenceBadgeTooltip(duration(remoteOrigin('Remote fast')))).toBe(
      'Referenced token was not imported\nReference: Remote fast',
    );
  });

  test('a remote reference with no name shows only "was not imported", and a name is HTML-escaped', () => {
    expect(referenceBadgeTooltip(duration(remoteOrigin()))).toBe(
      'Referenced token was not imported',
    );
    const color = {
      ...colorToken('c', plainColor()),
      origin: remoteOrigin('A & B'),
    };
    expect(referenceBadgeTooltip(color)).toBe(
      'Referenced token was not imported\nReference: A &amp; B',
    );
  });

  test('once the library is imported, the badge shows the referenced token by name', () => {
    const imported = {
      ...colorToken('ref', plainReferenceTo(accent, plainColor())),
      origin: {
        referenceOriginRemote: true,
        referenceOriginName: 'Remote accent',
      },
    };
    expect(referenceBadgeTooltip(imported)).toBe('Referenced token: accent');
  });

  test('a failed reference that is not remote shows no badge', () => {
    expect(
      referenceBadgeTooltip(duration({ referenceOriginId: 'VariableID:1:2' })),
    ).toBeNull();
  });

  test("a themed swatch takes the origin from the selected theme's override", () => {
    const remote = duration(remoteOrigin('Remote fast'));
    // Mode 2 overrides the remote reference with a plain 0ms
    const mode2 = themeOverriding(remote, { name: 'Fast-mode1-remote-ref' });
    expect(referenceBadgeTooltip(remote, [mode2])).toBeNull();
    // A plain token whose Mode 1 override is the remote reference
    const plain = duration(null);
    const mode1 = themeOverriding(plain, remoteOrigin('Remote fast'));
    expect(referenceBadgeTooltip(plain, [mode1])).toBe(
      'Referenced token was not imported\nReference: Remote fast',
    );
    // The last selected theme that overrides the token wins, and a theme without an override is skipped
    expect(referenceBadgeTooltip(plain, [mode1, mode2])).toBeNull();
    expect(
      referenceBadgeTooltip(remote, [mode2, { overriddenTokens: [] }]),
    ).toBeNull();
  });

  test('a color part from a library that was not imported gets its own line', () => {
    const localColorRemoteOpacity = {
      ...colorToken('28', ownOpacity(0.5, accent)),
      origin: { nestedReferences: { opacity: remotePart('Opacity/Disabled') } },
    };
    expect(referenceBadgeTooltip(localColorRemoteOpacity)).toBe(
      'Color: accent\nOpacity: Opacity/Disabled (not imported)',
    );
    const bothRemote = {
      ...colorToken('29', plainColor(0.5)),
      origin: {
        nestedReferences: {
          color: remotePart('Persistent/Black'),
          opacity: remotePart(),
        },
      },
    };
    expect(referenceBadgeTooltip(bothRemote)).toBe(
      'Color: Persistent/Black (not imported)\nOpacity: not imported',
    );
  });

  test('a failed color part that is not remote gets no line', () => {
    const deleted = {
      ...colorToken('27', plainColor(0.4)),
      origin: {
        nestedReferences: {
          color: {
            referenceOriginId: 'VariableID:1:2',
            referenceResolutionFailed: true,
          },
        },
      },
    };
    expect(referenceBadgeTooltip(deleted)).toBeNull();
  });
});

describe('fastRenderTokenStackToHtml', () => {
  test('own opacity renders the badge and the percent', () => {
    const html = fastRenderTokenStackToHtml({ variantKey: 'stack' }, [
      {
        themedTokens: [colorToken('accent-faded', ownOpacity(0.256))],
        themes: [],
      },
    ]);
    expect(html).toContain(
      'data-bs-custom-class="tooltip-multiline" title="Color: blue 500"',
    );
    expect(html).toContain('rgba(51,102,255,25.6%)');
  });

  test('color and opacity references render on two lines', () => {
    const html = fastRenderTokenStackToHtml({ variantKey: 'stack' }, [
      {
        themedTokens: [colorToken('accent-disabled', bothParts())],
        themes: [],
      },
    ]);
    expect(html).toContain(
      'title="Color: blue 500\nOpacity: opacity-disabled"',
    );
  });

  test('a color from a library that was not imported renders the two-line badge', () => {
    const remote = {
      ...colorToken('26', plainColor()),
      origin: {
        referenceOriginId: 'VariableID:7bb08c/5911:26',
        referenceOriginRemote: true,
        referenceOriginName: 'Persistent/Black',
      },
    };
    const html = fastRenderTokenStackToHtml({ variantKey: 'stack' }, [
      { themedTokens: [remote], themes: [] },
    ]);
    expect(html).toContain(
      'data-bs-custom-class="tooltip-multiline" title="Referenced token was not imported\nReference: Persistent/Black"',
    );
  });

  test('plain color renders no badge', () => {
    const html = fastRenderTokenStackToHtml({ variantKey: 'stack' }, [
      { themedTokens: [colorToken('plain', plainColor(0.256))], themes: [] },
    ]);
    expect(html).not.toContain('reference-badge');
    expect(html).toContain('rgba(51,102,255,25.6%)');
  });
});

const cubicBezier = (
  value: Omit<
    Extract<EasingTokenValue, { type: 'CubicBezier' }>,
    'type' | 'referencedTokenId'
  >,
): EasingTokenValue => ({
  type: 'CubicBezier',
  ...value,
  referencedTokenId: null,
});
const hold: EasingTokenValue = { type: 'Hold', referencedTokenId: null };

const curvePath = (svg: string) =>
  [...svg.matchAll(/<path d="([^"]+)"/g)].map((match) => match[1]).pop()!;

describe('easingDisplayValue', () => {
  test('shows Hold for a Hold value', () => {
    expect(easingDisplayValue(hold)).toBe('Hold');
  });

  test('shows the preset label for a known preset', () => {
    expect(
      easingDisplayValue(
        cubicBezier({
          x1: 0.34,
          y1: 1.56,
          x2: 0.64,
          y2: 1,
          preset: 'EaseOutBack',
        }),
      ),
    ).toBe('Ease out back');
  });

  test('shows the preset label even when the numbers differ from that preset', () => {
    expect(
      easingDisplayValue(
        cubicBezier({ x1: 0.1, y1: 0.2, x2: 0.3, y2: 0.4, preset: 'EaseIn' }),
      ),
    ).toBe('Ease in');
  });

  test('shows cubic-bezier with up to 3 decimals when there is no preset', () => {
    expect(
      easingDisplayValue(
        cubicBezier({ x1: 0.41999998688697815, y1: 0, x2: 0.12345, y2: -0.5 }),
      ),
    ).toBe('cubic-bezier(0.42, 0, 0.123, -0.5)');
  });

  test('shows the numbers for a preset this exporter does not know', () => {
    expect(
      easingDisplayValue(
        cubicBezier({ x1: 0.5, y1: 0, x2: 0.5, y2: 1, preset: 'Spring' }),
      ),
    ).toBe('cubic-bezier(0.5, 0, 0.5, 1)');
  });
});

describe('easingCurveSvg', () => {
  test('draws Hold flat along the bottom, then a rise at the end', () => {
    expect(curvePath(easingCurveSvg(hold))).toBe('M2 14H14V2');
  });

  test('draws Linear from the bottom-left to the top-right corner', () => {
    const path = curvePath(
      easingCurveSvg(
        cubicBezier({ x1: 0, y1: 0, x2: 1, y2: 1, preset: 'Linear' }),
      ),
    );
    expect(path).toBe('M2 14C2 14 14 2 14 2');
  });

  test('fits an overshooting Back curve inside the box', () => {
    const path = curvePath(
      easingCurveSvg(
        cubicBezier({
          x1: 0.68,
          y1: -0.6,
          x2: 0.32,
          y2: 1.6,
          preset: 'EaseInAndOutBack',
        }),
      ),
    );
    expect(path).toBe('M2 12.96C10.16 18.91 5.84 -2.91 14 3.04');
  });

  test('hides the curve from screen readers', () => {
    expect(easingCurveSvg(hold)).toContain('aria-hidden="true"');
  });
});
