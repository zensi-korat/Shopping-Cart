// Every localStorage key in the app, in one place so two features can never use the same name.
export const STORAGE_KEYS = {
  cart: 'shop-cart',
  theme: 'shop-theme',
} as const
