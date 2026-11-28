// Same breakpoints as the grid classes: 2 columns, 3 from `sm` (640px), 4 from `lg` (1024px).
export function getColumns(width: number) {
  if (width >= 1024) return 4
  if (width >= 640) return 3
  return 2
}
