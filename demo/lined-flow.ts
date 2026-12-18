export interface LinedFlowItem {
  aspectRatio: number;
  minWidth: number;
}
export interface LinedFlowRect {
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
}
interface SizedItem extends LinedFlowItem {
  desiredWidth: number;
}

function shrinkFactor(
  items: SizedItem[],
  lineItemsWidth: number,
  availableWidth: number,
  minSpacings: number,
): number {
  availableWidth -= minSpacings;
  lineItemsWidth -= minSpacings;
  const ignored = new Set<number>();
  let smaller = false;
  let scale = availableWidth / lineItemsWidth;
  do {
    smaller = false;
    scale = availableWidth / lineItemsWidth;
    for (const [index, item] of items.entries()) {
      if (ignored.has(index)) continue;
      if (item.minWidth > item.desiredWidth * scale) {
        availableWidth = Math.max(0, availableWidth - item.minWidth);
        lineItemsWidth = Math.max(0, lineItemsWidth - item.desiredWidth);
        ignored.add(index);
        smaller = true;
        break;
      }
    }
  } while (availableWidth > 0 && lineItemsWidth > 0 && smaller);
  return smaller ? 0 : scale;
}

function expandFactor(lineItemsWidth: number, availableWidth: number, minSpacings: number): number {
  return (availableWidth - minSpacings) / (lineItemsWidth - minSpacings);
}

/**
 * LinedFlowLayout.cpp::ComputeItemsLayoutFastPath, for ItemsStretch=Fill and no locked items.
 * A line is expanded only when that costs less than shrinking it with the next item. Single
 * oversized items shrink too, while MinWidth can make that impossible and force a new line.
 */
export function computeLinedFlowLayout(
  input: LinedFlowItem[],
  availableWidth: number,
  lineHeight: number,
  lineSpacing: number,
  minItemSpacing: number,
): LinedFlowRect[] {
  if (availableWidth <= 0 || lineHeight <= 0) return [];
  const items = input.map((item) => ({
    ...item,
    desiredWidth: Math.max(item.minWidth, item.aspectRatio * lineHeight),
  }));
  const rectangles: LinedFlowRect[] = [];
  let start = 0;
  let lineWidth = 0;
  let lineScale = 1;

  const finish = (end: number, scale: number) => {
    if (end <= start) return;
    let x = 0;
    const y = rectangles.length
      ? rectangles[rectangles.length - 1].y + lineHeight + lineSpacing
      : 0;
    for (let index = start; index < end; index += 1) {
      const item = items[index];
      const width = Math.max(item.minWidth, item.desiredWidth * scale);
      rectangles.push({ index, x, y, width, height: lineHeight });
      x += width + minItemSpacing;
    }
    start = end;
  };

  for (let index = 0; index < items.length; index += 1) {
    const arrangeWidth = items[index].desiredWidth;
    if (lineWidth === 0 || lineWidth + minItemSpacing + arrangeWidth > availableWidth) {
      const count = index - start;
      if (count > 0) {
        const withNext = items.slice(start, index + 1);
        const shrink = shrinkFactor(
          withNext,
          lineWidth + minItemSpacing + arrangeWidth,
          availableWidth,
          count * minItemSpacing,
        );
        const expand = expandFactor(lineWidth, availableWidth, (count - 1) * minItemSpacing);
        if (expand - 1 < 1 - shrink || shrink === 0) {
          finish(index, expand);
          lineScale = 1;
        } else {
          lineWidth += minItemSpacing + arrangeWidth;
          lineScale = shrink;
          if (lineWidth >= availableWidth) {
            finish(index + 1, lineScale);
            lineWidth = 0;
            lineScale = 1;
          }
          continue;
        }
      }
      if (index > start) finish(index, lineScale);
      lineWidth = arrangeWidth;
      lineScale = 1;
    } else {
      lineWidth += minItemSpacing + arrangeWidth;
    }
    if (lineWidth >= availableWidth) {
      let scale = lineScale;
      if (index === start && lineWidth !== availableWidth) {
        scale = shrinkFactor([items[index]], lineWidth, availableWidth, 0);
      }
      finish(index + 1, scale);
      lineWidth = 0;
      lineScale = 1;
    }
  }
  finish(items.length, lineScale);
  return rectangles;
}
