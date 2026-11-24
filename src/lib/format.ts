const PRICE = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

export function formatPrice(price: number) {
  return PRICE.format(price)
}

// DummyJSON categories are slugs: 'womens-watches' → 'Womens watches'.
export function formatCategory(slug: string) {
  const words = slug.replaceAll('-', ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}
