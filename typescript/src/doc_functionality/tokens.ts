// --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- ---
// MARK: - Imports
import { isNonEmptyString } from './general-utils'
import { escapeHtml } from './string_utils'

// --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- --- ---
// MARK: - Tokens

/**  Convert group into properly formatted header */
export function fullTokenGroupName(tokenGroup: TokenGroup) {
  // Retrieve token group path
  return [...tokenGroup.path, tokenGroup.name].join("/")
}

/**  Convert group into properly formatted header */
export function formattedTokenGroupHeader(tokenGroup: TokenGroup, showSubpath: boolean) {
  // Return false if the group is root
  if (tokenGroup.isRoot) {
    return false
  }

  // Retrieve token group either including or not including the path to the group
  if (tokenGroup.path.length > 0 && showSubpath) {
    let light = tokenGroup.path.join(" / ")
    let dark = tokenGroup.name
    return `<span class="light">${light} / </span>${dark}`
  } else {
    return tokenGroup.name
  }
}

/** Describe complex gradient token */
export function gradientDescription(gradientToken: GradientToken) {
  // Describe gradient as (type) (stop1, stop2 ...) for each gradient layer
  return gradientToken.value.map(gradient => {
    let type = `${gradient.type} Gradient`
    let stops = gradient.stops
      .map((stop) => {
        return `${tokenValueToHex(stop.color)}, ${(stop.position * 100).toFixed(2)}%`
      })
      .join(", ")

    return `${type}, ${stops})`
  }).join(" + ")
}

/** Describe complex gradient value as token */
export function gradientTokenValue(gradientToken: GradientToken) {

  let gradientTypes = gradientToken.value.map(gradient => {
    let gradientType = ""

    switch (gradient.type) {
      case "Linear":
        // calculate the gradient angle
        const deltaX = Math.round((gradient.to.x - gradient.from.x)*100);
        const deltaY = Math.round((gradient.to.y - gradient.from.y)*100);

        // adding 90 to move the angle to the correct position
        // todo: take into account the direction of the gradient and position of the each stop
        const angle = Math.round(Math.atan2(deltaY, deltaX)*(180/Math.PI))+90;

        gradientType = `linear-gradient(${angle}deg, `
        break
      case "Radial":
        gradientType = "radial-gradient(circle, "
        break
      case "Angular":
        gradientType = "conic-gradient("
        break
    }

    // Describe gradient as (type) (stop1, stop2 ...)
    // Example: radial-gradient(circle, rgba(63,94,251,1) 0%, rgba(252,70,107,1) 100%);
    let stops = gradient.stops
      .map((stop) => {
        return `${tokenValueToHex(stop.color)} ${(stop.position * 100).toFixed(2)}%`
      })
      .join(", ")

    return `${gradientType}${stops})`
  }).join(", ")

  return gradientTypes
}

/** Describe complex shadow token */
export function shadowDescription(shadowToken: ShadowToken) {

  let connectedShadow = shadowToken.value?.reverse().map((shadow) => {
      return shadowTokenValue(shadow)
    })
    .join(", ")
  

  return connectedShadow
}

/** Convert complex shadow value to CSS representation */
export function shadowTokenValue(shadowToken: ShadowTokenValue): string {

  var blurRadius = getValueWithPixels(nonNegativeValue(shadowToken.radius));
  var offsetX = getValueWithPixels(shadowToken.x);
  var offsetY = getValueWithPixels(shadowToken.y);
  var spreadRadius = getValueWithPixels(shadowToken.spread);

  return `${shadowToken.type === "Inner" ? "inset " : ""}${offsetX} ${offsetY} ${blurRadius} ${spreadRadius} ${getFormattedColor(shadowToken.color, true, shadowToken.opacity)}`
}


export function getFormattedColor(colorValue: ColorTokenValue, forceRgbFormat: boolean = false, customOpacity: MeasureTokenValue | null = null): string {
  // Use custom opacity if provided, otherwise use color value's opacity
  const opacity = customOpacity?.measure ?? colorValue.opacity.measure;

  if (opacity === 1) {
    if (forceRgbFormat) {
      return `rgb(${colorValue.color.r},${colorValue.color.g},${colorValue.color.b})`
    } else {
      // return as hex by default
      return rgbToHex(colorValue.color.r, colorValue.color.g, colorValue.color.b)
    }
  } else {
    // Colors show a one-decimal percent, as Cloud does. Shadows pass customOpacity and keep a 0–1 alpha
    const alpha = customOpacity === null
      ? `${Math.round(opacity * 1000) / 10}%`
      : Number(opacity.toFixed(2))
    return `rgba(${colorValue.color.r},${colorValue.color.g},${colorValue.color.b},${alpha})`
  }
}

/**
 * Tooltip for the reference badge: `Referenced token: <name>` for a plain reference; Cloud's
 * `Referenced token was not imported` + `Reference: <name>` for a reference to a Figma library that was not imported;
 * else one line per referenced part of a color (`Color: <name>`, `Opacity: <name>`, `<Part>: <name> (not imported)`, or `<Part>: not imported` with no name),
 * joined by a newline; null when there is none.
 * `themes` are the swatch's selected themes: a themed token keeps the base token's `origin`, so the origin comes from the override.
 * Names are HTML-escaped, since callers print the text straight into a `title` attribute.
 */
export function referenceBadgeTooltip(token: any, themes?: any[]): string | null {
  const value = token?.value
  if (isNonEmptyString(value?.referencedTokenId)) {
    return value.referencedToken ? `Referenced token: ${referenceName(value.referencedToken)}` : null
  }
  // A reference to a Figma library that was not imported leaves the value plain; only the origin records the reference
  const origin = swatchOrigin(token, themes)
  if (origin?.referenceOriginRemote && isNonEmptyString(origin.referenceOriginId)) {
    const name = escapeHtml(origin.referenceOriginName)
    return name ? `Referenced token was not imported\nReference: ${name}` : 'Referenced token was not imported'
  }
  if (token?.tokenType !== 'Color') return null
  const lines = [['color', 'Color'], ['opacity', 'Opacity']].flatMap(([part, label]) => {
    // Pulsar leaves `referencedToken` unset when it cannot find the referenced token
    if (value?.[part]?.referencedToken) return [`${label}: ${referenceName(value[part].referencedToken)}`]
    // A part whose reference failed to resolve and has no `referencedTokenId`, as in the SDK's `TokenUtils.failedColorPartReference`;
    // unlike the SDK, only a part from a library that was not imported counts
    const failed = origin?.nestedReferences?.[part]
    if (!failed?.referenceResolutionFailed || !failed.referenceOriginRemote || isNonEmptyString(value?.[part]?.referencedTokenId)) return []
    const name = escapeHtml(failed.referenceOriginName)
    return [name ? `${label}: ${name} (not imported)` : `${label}: not imported`]
  })
  return lines.length > 0 ? lines.join('\n') : null
}

/** The origin behind a swatch's value: the override's in the last selected theme that overrides the token, else the token's own */
function swatchOrigin(token: any, themes?: any[]): any {
  return themedToken(token, themes)?.origin ?? null
}

function themedToken(token: any, themes?: any[]): any {
  for (const theme of [...(themes ?? [])].reverse()) {
    const override = theme?.overriddenTokens?.find((t: any) => t.id === token?.id)
    if (override) return override
  }
  return token
}

function referenceName(source: any): string {
  let name = String(source.name || '')
  // Short names (e.g. "50", "L1") are ambiguous alone, so prepend the parent group name
  if (name.length < 4 && source.parent) {
    name = String(source.parent.name || '') + ' ' + name
  }
  return escapeHtml(name) ?? ''
}

function rgbToHex(r: number, g: number, b:number) {
  return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

/** Convert token value to 6-digit hex, or 8-hex when there is lower opacity */
export function tokenValueToHex(tokenValue: ColorTokenValue) {
  // Handle undefined/invalid token value
  if (!tokenValue || !tokenValue.color) {
    return '';
  }

  const { r, g, b } = tokenValue.color;
  const opacity = tokenValue.opacity?.measure;

  // Convert RGB to 6-digit hex
  const hex = rgbToHex(r, g, b).toLowerCase();

  // If opacity is 1 or undefined, return 6-digit hex
  if (opacity === 1) {
    return hex;
  }

  // Convert opacity to 2-digit hex and append to create 8-digit hex
  const alphaHex = Math.round(opacity * 255).toString(16).padStart(2, '0');
  return `${hex}${alphaHex}`;
}


/** Describe complex shadow token */
export function typographyDescription(typographyToken: TypographyToken) {
  let value = typographyToken.value
  let fontName = `${value.fontFamily.text} ${value.fontWeight.text}`
  let fontValue = `${value.fontSize.measure}${measureTypeIntoReadableUnit(value.fontSize.unit)}`
  let lineHeightValue = value.lineHeight?.measure ? `/${value.lineHeight.measure}${measureTypeIntoReadableUnit(value.lineHeight.unit)}` : '';
  let textDecoration: string = ""
  let textCase: string = ""
  if (value.textDecoration.value !== null && value.textDecoration.value !== "None") {
    textDecoration = `, ${value.textDecoration.value.toLowerCase()}`
  }
  if (value.textCase.value !== null && value.textCase.value !== "Original") {
    textCase = `, ${convertTextCaseToTextTransform(value.textCase.value)}`
  }

  return `${fontName} ${fontValue}${lineHeightValue}${textDecoration}${textCase}`
}

function getValueWithPixels(value: number, forceUnit?: boolean): string {
  if (value === 0 && forceUnit !== true) {
    return `${value}`
  } else {
    return `${value}px`
  }
}

export function measureValueToReadableUnit(value: MeasureTokenValue, token?: Token, themes?: any[]) {
  const measure = value.unit === "Ms" && isFigmaOrigin(valueOwnerOrigin(value, token, themes))
    ? Math.round(value.measure)
    : value.measure

  return `${measure}${measureTypeIntoReadableUnit(value.unit)}`
}

function isFigmaOrigin(origin: any): boolean {
  return origin?.sourceType === "Figma" || origin?.sourceType === "FigmaVariablesPlugin"
}

function valueOwnerOrigin(value: MeasureTokenValue, token?: Token, themes?: any[]): any {
  const seen = new Set<MeasureToken>()
  let owner = themedToken(value.referencedToken, themes)

  while (owner && !seen.has(owner)) {
    seen.add(owner)
    if (!owner.value?.referencedTokenId) return owner.origin ?? null
    owner = themedToken(owner.value.referencedToken, themes)
  }

  return swatchOrigin(token, themes)
}

function nonNegativeValue(num: number) {
  if (num <= 0) {
    return 0
  } else {
    return num
  }
}

/** Convert type to CSS unit */
export function measureTypeIntoReadableUnit(type: Unit): string {

  switch (type) {
    case "Points":
      return "pt"
    case "Pixels":
      return "px"
    case "Percent":
      return "%"
    case "Ems":
      return "em"
    case "Rem":
      return "rem"
    case "Ms":
      return "ms"
    case "Raw":
      return ""
  }
}

/** Convert textCase to CSS text transform */
export function convertTextCaseToTextTransform(textCase: TextCase, includeCSSPropertyName: boolean = false): string {
  let value: string;
  let property: string;

  switch (textCase) {
    case "Upper":
      value = "uppercase"
      property = "text-transform"
      break
    case "Lower":
      value = "lowercase" 
      property = "text-transform"
      break
    case "Camel":
      value = "capitalize"
      property = "text-transform"
      break
    case "SmallCaps":
      value = "small-caps"
      property = "font-variant"
      break
    case "Original":
      value = "none"
      property = "text-transform"
      break
    default:
      value = "none"
      property = "text-transform"
      break
  }

  return includeCSSPropertyName ? `${property}: ${value}` : value
}

/** Convert textCase to CSS text transform */
export function convertTextDecorationToCSS(textDecoration: TextDecoration): string {

  switch (textDecoration) {
    case "Underline":
      return "underline"
    case "Strikethrough":
      return "line-through"
    default: 
      return "none"
  }
}

/** Convert subfamily to CSS font weight */
export function convertSubfamilyToFontWeight(subfamily: string): string {
  const numericPrefix = subfamily.trim().match(/^\d+(\.\d+)?/)
  if (numericPrefix && Number(numericPrefix[0]) >= 100 && Number(numericPrefix[0]) <= 1000) {
    return numericPrefix[0]
  }
  return fontWeightsByName.get(parseSubfamily(subfamily).weightName) ?? "400"
}

function parseSubfamily(subfamily: string): { weightName: string; slant: "italic" | "oblique" | "normal" } {
  const lowercased = subfamily.toLowerCase()
  const letters = lowercased.replace(/italic|oblique/g, "").replace(/[^a-z]/g, "")
  const adobeWeightName = letters.endsWith("it") ? letters.slice(0, -2) : undefined
  const hasAdobeItalicSuffix =
    adobeWeightName !== undefined && (adobeWeightName === "" || fontWeightsByName.has(adobeWeightName))
  const weightName = hasAdobeItalicSuffix ? adobeWeightName : letters
  if (lowercased.includes("oblique")) {
    return { weightName, slant: "oblique" }
  }
  return { weightName, slant: lowercased.includes("italic") || hasAdobeItalicSuffix ? "italic" : "normal" }
}

const fontWeightsByName = new Map<string, string>([
  ["thin", "100"],
  ["hairline", "100"],
  ["extrathin", "100"],
  ["ultrathin", "100"],
  ["extralight", "200"],
  ["ultralight", "200"],
  ["light", "300"],
  ["semilight", "350"],
  ["demilight", "350"],
  ["regular", "400"],
  ["normal", "400"],
  ["book", "400"],
  ["roman", "400"],
  ["medium", "500"],
  ["semibold", "600"],
  ["demibold", "600"],
  ["demi", "600"],
  ["bold", "700"],
  ["extrabold", "800"],
  ["ultrabold", "800"],
  ["heavy", "900"],
  ["black", "900"],
  ["extraheavy", "950"],
  ["ultraheavy", "950"],
  ["extrablack", "950"],
  ["ultrablack", "950"],
])

export function convertSubfamilyToFontStyle(subfamily: string): string {
  return parseSubfamily(subfamily).slant
}

/** Convert a font weight token value to CSS weight and style */
export function convertFontWeightTokenToCSS(fontWeight: string): string {
  return `font-weight: ${convertSubfamilyToFontWeight(fontWeight)}; font-style: ${convertSubfamilyToFontStyle(fontWeight)}`
}

export function extendFontFamily(fontFamily: string) {
  return fontFamily.includes(" ")
    ? `'${fontFamily}', '${fontFamily.replace(" ", "")}', Inter, sans-serif`
    : `'${fontFamily}', Inter, sans-serif`;
}

/** Scale token values so they are still okay in smaller previews */
export function convertTypographyTokenToCSS(typographyToken: TypographyToken, maxFontSize: boolean = false): string {

  let fontFamily = typographyToken.value.fontFamily.text;
  let fontSize = normalizeFontSizeCSS(typographyToken.value.fontSize, maxFontSize);
  let textCase = convertTextCaseToTextTransform(typographyToken.value.textCase.value, true);
  let fontWeightCSS = convertFontWeightTokenToCSS(typographyToken.value.fontWeight.text);
  let textDecorationCSS = convertTextDecorationToCSS(typographyToken.value.textDecoration.value);
  let extendedFontFamily = extendFontFamily(fontFamily);

  return `font-family: ${extendedFontFamily}; ${fontWeightCSS}; font-size: ${fontSize}; text-decoration: ${textDecorationCSS}; ${textCase};`
}

export function normalizeFontSizeCSS(fontSize: MeasureTokenValue, maxFontSize: boolean = false) {
  let fontSizeMeasure = fontSize.measure;
  const remBase = 16;

  if (maxFontSize === true) {
    const actualSize = fontSize.unit === "Rem" ? fontSize.measure * remBase : fontSize.measure;
    if (actualSize > 24) {
      fontSizeMeasure = fontSize.unit === "Rem" ? 24/remBase : 24;
    }
  }

  return `${fontSizeMeasure}${measureTypeIntoReadableUnit(fontSize.unit)}`;
}

/** Get color value from settings option */
export function getColorValueFromSettings(value: string | null, alias: ColorToken | null): string | null {
  if (value !== null) {
    return value;
  } else if (alias !== null) {
      return `${tokenValueToHex(alias.value)}`;
  } else {
    return null;
  }
}

/*
Return themedToken if non-empty, otherwise return token value 
*/
export function safeToken(themedToken: Token[], token: Token) {
  return themedToken[0] ?? token
}


/*
 Return CSS value for border style
*/
export function getBorderStyleValue(borderStyle: BorderStyle): string {
  return borderStyle?.toLowerCase() ?? "solid"
}

/** Check if the token is in part of dimension token group */
export function isDimensionToken(tokenType: TokenType): boolean {
  return (
    tokenType === "BorderRadius" ||
    tokenType === "BorderWidth" ||
    tokenType === "Dimension" || // Generic dimension in product
    tokenType === "Duration" ||
    tokenType === "FontSize" ||
    tokenType === "LetterSpacing" ||
    tokenType === "LineHeight" ||
    tokenType === "Opacity" ||
    tokenType === "ParagraphSpacing" ||
    tokenType === "Size" ||
    tokenType === "Space" ||
    tokenType === "ZIndex"
  )
}

/** Check if the token is in part of string token group */
export function isStringToken(tokenType: TokenType): boolean {
  return (
    tokenType === "ProductCopy" || 
    tokenType === "String" || 
    tokenType === "FontFamily" || 
    tokenType === "FontWeight"
  )
}
/** Check if the token is in part of string options group */
export function isOptionsToken(tokenType: TokenType): boolean {
  return (
    tokenType === "TextDecoration" ||
    tokenType === "TextCase" ||
    tokenType === "Visibility"
  )
}

/* Converts decimal opacity to percentage */
export function decimalOpacityToPercentage(token: MeasureTokenValue): string {
  return `${Math.round(token.measure * 100)}%`
}

const EASING_PRESET_LABELS: Record<string, string> = {
  Linear: "Linear",
  EaseIn: "Ease in",
  EaseOut: "Ease out",
  EaseInAndOut: "Ease in and out",
  EaseInBack: "Ease in back",
  EaseOutBack: "Ease out back",
  EaseInAndOutBack: "Ease in and out back",
}

/** Text that token blocks show for an Easing value */
export function easingDisplayValue(value: EasingTokenValue): string {
  if (value.type === "Hold") {
    return "Hold"
  }

  // A preset that this exporter does not know has no label, so the numbers show instead
  const presetLabel = value.preset ? EASING_PRESET_LABELS[value.preset] : undefined
  if (presetLabel) {
    return presetLabel
  }

  const numbers = [value.x1, value.y1, value.x2, value.y2].map((n) => Math.round(n * 1000) / 1000)
  return `cubic-bezier(${numbers.join(", ")})`
}

/** Inline SVG preview of an easing curve */
export function easingCurveSvg(value: EasingTokenValue): string {
  const grid = [2, 6, 10, 14].flatMap((y) => [2, 6, 10, 14].map((x) => `M${x} ${y}h0`)).join("")
  const curve = value.type === "Hold" ? "M2 14H14V2" : cubicBezierPath(value)

  return `<svg class="token-preview-container-easing" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path class="dots" d="${grid}" stroke-linecap="round" vector-effect="non-scaling-stroke"/><path d="${curve}" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`
}

function cubicBezierPath({ x1, y1, x2, y2 }: Extract<EasingTokenValue, { type: "CubicBezier" }>): string {
  const curveYs = Array.from({ length: 65 }, (_, i) => {
    const t = i / 64
    return 3 * (1 - t) ** 2 * t * y1 + 3 * (1 - t) * t ** 2 * y2 + t ** 3
  })

  // Back presets overshoot 0–1, so the curve is fitted to the box instead of clipped
  const minY = Math.min(0, ...curveYs)
  const maxY = Math.max(1, ...curveYs)
  const roundTo2Decimals = (n: number) => Math.round(n * 100) / 100
  const toX = (x: number) => roundTo2Decimals(2 + x * 12)
  const toY = (y: number) => roundTo2Decimals(14 - ((y - minY) / (maxY - minY)) * 12)

  return `M2 ${toY(0)}C${toX(x1)} ${toY(y1)} ${toX(x2)} ${toY(y2)} 14 ${toY(1)}`
}
