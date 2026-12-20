import type { GridOptions, SquareButtonCardConfig } from "./types";

/**
 * The card's size in a sections view when the configuration gives none: a
 * quarter of a section, as high as it is wide. With `rows: auto` the grid
 * gives the card no height, so the square comes from the width.
 */
export const GRID_OPTIONS: GridOptions = { columns: 3, rows: "auto", min_columns: 2 };

/**
 * True when a sections view gives the card a number of rows: it then fills
 * that height instead of staying square.
 */
export function hasFixedRows(config: SquareButtonCardConfig): boolean {
  // `layout_options` is the name before Home Assistant 2024.11.
  const rows = config.grid_options?.rows ?? config.layout_options?.grid_rows ?? GRID_OPTIONS.rows;
  return typeof rows === "number";
}
