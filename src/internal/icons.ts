/**
 * The icons WinUI uses for the controls this library ships.
 *
 * They come from @fluentui/svg-icons (MIT), Microsoft's icon set for Fluent UI. WinUI's
 * Segoe Fluent Icons glyphs look identical but the font is not redistributable, so the vector
 * source is the portable choice. Each is imported as text and inlined; the fill comes from
 * `currentColor`, which is also how WinUI tints an icon.
 */
import accessibility from "@fluentui/svg-icons/icons/accessibility_20_regular.svg?raw";
import book from "@fluentui/svg-icons/icons/book_20_regular.svg?raw";
import checkmark12 from "@fluentui/svg-icons/icons/checkmark_12_regular.svg?raw";
import chevronDown from "@fluentui/svg-icons/icons/chevron_down_20_regular.svg?raw";
import chevronLeft from "@fluentui/svg-icons/icons/chevron_left_20_regular.svg?raw";
import chevronRight from "@fluentui/svg-icons/icons/chevron_right_20_regular.svg?raw";
import clock from "@fluentui/svg-icons/icons/clock_20_regular.svg?raw";
import copy from "@fluentui/svg-icons/icons/copy_20_regular.svg?raw";
import color from "@fluentui/svg-icons/icons/color_20_regular.svg?raw";
import close from "@fluentui/svg-icons/icons/dismiss_20_regular.svg?raw";
import code from "@fluentui/svg-icons/icons/code_20_regular.svg?raw";
import grid from "@fluentui/svg-icons/icons/grid_20_regular.svg?raw";
import github from "./icons/github.svg?raw";
import home from "@fluentui/svg-icons/icons/home_20_regular.svg?raw";
import info from "@fluentui/svg-icons/icons/info_20_regular.svg?raw";
import calendar from "@fluentui/svg-icons/icons/calendar_20_regular.svg?raw";
import checkmarkCircle from "@fluentui/svg-icons/icons/checkmark_circle_20_regular.svg?raw";
import errorCircle from "@fluentui/svg-icons/icons/error_circle_20_regular.svg?raw";
import eye from "@fluentui/svg-icons/icons/eye_20_regular.svg?raw";
import warning from "@fluentui/svg-icons/icons/warning_20_regular.svg?raw";
import menu from "@fluentui/svg-icons/icons/line_horizontal_3_20_regular.svg?raw";
import open from "@fluentui/svg-icons/icons/open_20_regular.svg?raw";
import paintBrush from "@fluentui/svg-icons/icons/paint_brush_20_regular.svg?raw";
import search from "@fluentui/svg-icons/icons/search_20_regular.svg?raw";
import settings from "@fluentui/svg-icons/icons/settings_20_regular.svg?raw";
import star from "@fluentui/svg-icons/icons/star_20_regular.svg?raw";
import starFilled from "@fluentui/svg-icons/icons/star_20_filled.svg?raw";
import subtract from "@fluentui/svg-icons/icons/subtract_20_regular.svg?raw";
import subtract12 from "@fluentui/svg-icons/icons/subtract_12_regular.svg?raw";
import square from "@fluentui/svg-icons/icons/square_20_regular.svg?raw";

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
