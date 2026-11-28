// How many products one request loads (the server's `limit`).
export const PRODUCTS_PAGE_SIZE = 20

// The catalogue grid: 2 columns, 3 from `sm` (640px), 4 from `lg` (1024px). getColumns() in
// features/shop/products/products.ts uses the same breakpoints.
export const PRODUCT_GRID = 'grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4'

// Every admin table row is the same height: 40px image + 16px cell padding + 1px border.
export const ADMIN_PRODUCT_ROW_HEIGHT = 57
