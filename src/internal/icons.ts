/**
 * The icons WinUI uses for the controls this library ships.
 *
 * The vectors are extracted from Fluent System Icons (MIT) into ./icons, the set WinUI's Segoe
 * Fluent Icons glyphs match; the font itself is not redistributable, so the vector source is the
 * portable choice. Each is imported as text and inlined; the fill comes from `currentColor`,
 * which is also how WinUI tints an icon.
 */
import accessibility from "./icons/accessibility_20_regular.svg?raw";
import book from "./icons/book_20_regular.svg?raw";
import checkmark12 from "./icons/checkmark_12_regular.svg?raw";
import chevronDown from "./icons/chevron_down_20_regular.svg?raw";
import chevronLeft from "./icons/chevron_left_20_regular.svg?raw";
import chevronRight from "./icons/chevron_right_20_regular.svg?raw";
import clock from "./icons/clock_20_regular.svg?raw";
import copy from "./icons/copy_20_regular.svg?raw";
import color from "./icons/color_20_regular.svg?raw";
import close from "./icons/dismiss_20_regular.svg?raw";
import code from "./icons/code_20_regular.svg?raw";
import grid from "./icons/grid_20_regular.svg?raw";
import github from "./icons/github.svg?raw";
import home from "./icons/home_20_regular.svg?raw";
import info from "./icons/info_20_regular.svg?raw";
import calendar from "./icons/calendar_20_regular.svg?raw";
import checkmarkCircle from "./icons/checkmark_circle_20_regular.svg?raw";
import errorCircle from "./icons/error_circle_20_regular.svg?raw";
import eye from "./icons/eye_20_regular.svg?raw";
import warning from "./icons/warning_20_regular.svg?raw";
import menu from "./icons/line_horizontal_3_20_regular.svg?raw";
import open from "./icons/open_20_regular.svg?raw";
import paintBrush from "./icons/paint_brush_20_regular.svg?raw";
import search from "./icons/search_20_regular.svg?raw";
import settings from "./icons/settings_20_regular.svg?raw";
import share from "./icons/share_20_regular.svg?raw";
import star from "./icons/star_20_regular.svg?raw";
import starFilled from "./icons/star_20_filled.svg?raw";
import subtract from "./icons/subtract_20_regular.svg?raw";
import subtract12 from "./icons/subtract_12_regular.svg?raw";
import square from "./icons/square_20_regular.svg?raw";

export const icons = {
  accessibility,
  book,
  "chevron-down": chevronDown,
  "chevron-left": chevronLeft,
  "chevron-right": chevronRight,
  copy,
  calendar,
  "checkmark-circle": checkmarkCircle,
  clock,
  close,
  color,
  code,
  "error-circle": errorCircle,
  eye,
  github,
  grid,
  home,
  info,
  menu,
  open,
  "paint-brush": paintBrush,
  search,
  settings,
  share,
  square,
  star,
  "star-filled": starFilled,
  subtract,
  "checkmark-12": checkmark12,
  "subtract-12": subtract12,
  warning,
} as const;

export type IconName = keyof typeof icons;

export function iconMarkup(name: string): string {
  return icons[name as IconName] ?? "";
}
