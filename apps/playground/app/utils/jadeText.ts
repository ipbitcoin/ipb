import { JADE_FONTS } from "./jadeFonts";
import type { JadeFontName } from "./jadeFonts";
import { GLYPH_SHEET, JADE_GLYPHS } from "./jadeGlyphs";
import type { JadeGlyphSet } from "./jadeGlyphs";

/**
 * Laying out Jade's bitmap text: each character advances by
 * max(width, x delta) + 1 pixels (the firmware's rule), and lines wrap
 * at any character, not at word boundaries, as gui.c does.
 */

function advance(char: string, name: JadeFontName): number {
  const glyph = JADE_FONTS[name].glyphs[char] ?? JADE_FONTS[name].glyphs[" "];
  if (!glyph) {
    return 0;
  }
  const width = glyph[2];
  const delta = glyph[6];
  return Math.max(width, delta) + 1;
}

export function textWidth(text: string, name: JadeFontName): number {
  let total = 0;
  for (const char of text) {
    total += advance(char, name);
  }
  return total;
}

/** Splits text into lines no wider than `max`, breaking anywhere. */
export function wrapText(
  text: string,
  name: JadeFontName,
  max: number
): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    let width = 0;
    for (const char of paragraph) {
      const step = advance(char, name);
      if (width + step > max && line) {
        lines.push(line);
        line = "";
        width = 0;
      }
      line += char;
      width += step;
    }
    lines.push(line);
  }
  return lines;
}

function mask(
  src: string,
  x: number,
  y: number,
  width: number,
  height: number
) {
  const position = `-${x}px -${y}px`;
  const size = `${width}px ${height}px`;
  return {
    WebkitMaskImage: `url(${src})`,
    WebkitMaskPosition: position,
    WebkitMaskRepeat: "no-repeat",
    WebkitMaskSize: size,
    maskImage: `url(${src})`,
    maskPosition: position,
    maskRepeat: "no-repeat",
    maskSize: size,
  };
}

/** Absolute styles for each glyph of `text`, white by default. */
export function glyphStyles(text: string, name: JadeFontName, color: string) {
  const font = JADE_FONTS[name];
  const styles = [];
  let x = 0;
  for (const char of text) {
    const glyph = font.glyphs[char];
    if (glyph) {
      const [atlasX, atlasY, width, height, offsetX, offsetY] = glyph;
      if (width > 0 && height > 0) {
        // Each atlas cell is a line tall, with the glyph drawn
        // `offsetY` rows down, as on the screen. A one-pixel stroke
        // ("I", "|") gets an empty column beside it, so the device
        // scaled down to fit does not round it away.
        const box = Math.max(width, 2);
        styles.push({
          ...mask(
            font.atlas,
            atlasX,
            atlasY + offsetY,
            font.atlasWidth,
            font.atlasHeight
          ),
          backgroundColor: color,
          height: `${height}px`,
          left: `${x + offsetX}px`,
          top: `${offsetY}px`,
          width: `${box}px`,
        });
      }
    }
    x += advance(char, name);
  }
  return styles;
}

/** A symbol from the firmware's icon fonts, as a mask in `color`. */
export function symbolStyle(set: JadeGlyphSet, char: string, color: string) {
  const entry = JADE_GLYPHS[set][char];
  if (!entry) {
    return null;
  }
  const [x, width, height] = entry;
  return {
    ...mask(GLYPH_SHEET.src, x, 0, GLYPH_SHEET.width, GLYPH_SHEET.height),
    backgroundColor: color,
    height: `${height}px`,
    width: `${width}px`,
  };
}
