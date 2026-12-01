import { describe, expect, it } from 'vitest'
import { checkoutFormSchema } from '../api/checkoutSchema'
import { EMPTY_CHECKOUT_FORM, formatShippingPrice } from '../checkout'

const home = {
  name: 'Ada Lovelace',
  line1: '12 Market Street',
  line2: '',
  city: 'London',
  state: '',
  postalCode: 'N1 9GU',
  country: 'GB',
}
const filled = { ...EMPTY_CHECKOUT_FORM, email: 'ada@example.com', shipping: home }

function errorPaths(values: unknown) {
  const result = checkoutFormSchema.safeParse(values)
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'))
}

describe('checkoutFormSchema', () => {
  it('accepts a filled-in form', () => {
    expect(errorPaths(filled)).toEqual([])
  })

  it('names every missing field', () => {
    expect(errorPaths(EMPTY_CHECKOUT_FORM)).toEqual([
      'email',
      'shipping.name',
      'shipping.line1',
      'shipping.city',
      'shipping.postalCode',
      'shipping.country',
    ])
  })

  it('ignores the empty billing fields while "same as delivery" is ticked', () => {
    expect(errorPaths({ ...filled, billingSameAsShipping: true })).toEqual([])
  })

  it('only accepts a shipping method the shop offers', () => {
    expect(errorPaths({ ...filled, shippingMethod: 'express' })).toEqual([])
    expect(errorPaths({ ...filled, shippingMethod: 'rocket' })).toEqual(['shippingMethod'])
  })

  it('checks the billing address once "same as delivery" is unticked', () => {
    expect(errorPaths({ ...filled, billingSameAsShipping: false })).toContain('billing.city')
    expect(errorPaths({ ...filled, billingSameAsShipping: false, billing: home })).toEqual([])
  })
})

describe('formatShippingPrice', () => {
  it('says "Free" for 0 and shows other prices in dollars', () => {
    expect(formatShippingPrice(0)).toBe('Free')
    expect(formatShippingPrice(4.99)).toBe('$4.99')
  })
})
