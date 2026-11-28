/** Shared conversions from XAML text enums and units to CSS. */

const TEXT_ALIGN: Record<string, string> = {
  "0": "center",
  center: "center",
  "1": "start",
  left: "start",
  start: "start",
  "2": "end",
  right: "end",
  end: "end",
  "3": "justify",
  justify: "justify",
  "4": "start",
  detectfromcontent: "start",
};

const TEXT_WRAP: Record<string, string> = {
  "1": "nowrap",
  nowrap: "nowrap",
  "2": "normal",
  wrap: "normal",
  "3": "normal",
  wrapwholewords: "normal",
};

const FONT_STYLE: Record<string, string> = {
  "0": "normal",
  normal: "normal",
  "1": "oblique",
  oblique: "oblique",
  "2": "italic",
  italic: "italic",
};

const FONT_WEIGHT: Record<string, string> = {
  thin: "100",
  extralight: "200",
  light: "300",
  semilight: "350",
  normal: "400",
  regular: "400",
  medium: "500",
  semibold: "600",
  bold: "700",
  extrabold: "800",
  black: "900",
  extrablack: "950",
};

export const textAlign = (value: string) => TEXT_ALIGN[value.toLowerCase()] ?? "";
export const textWrap = (value: string) => TEXT_WRAP[value.toLowerCase()] ?? "";
export const fontStyle = (value: string) => FONT_STYLE[value.toLowerCase()] ?? "";
export const fontWeight = (value: string) => FONT_WEIGHT[value.toLowerCase()] ?? "";
export const fontSize = (value: string) => (/^[\d.]+$/.test(value) ? value + "px" : value);
export const characterSpacing = (value: string) =>
  /^-?[\d.]+$/.test(value) ? Number(value) / 1000 + "em" : value;
export const headingLevel = (value: string) => Number(value.match(/\d+/)?.[0] ?? 0);
