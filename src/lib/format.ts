import { PRICE_FORMAT } from '@/constants/format'

export function formatPrice(price: number) {
  return PRICE_FORMAT.format(price)
}

// DummyJSON categories are slugs: 'womens-watches' → 'Womens watches'.
export function formatCategory(slug: string) {
  const words = slug.replaceAll('-', ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}
