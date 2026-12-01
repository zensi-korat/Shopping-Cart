// The countries we ship to. Must match SHIPPING_COUNTRIES in server/constants.ts (the server checks again).
export const COUNTRY_CODES = ['US', 'CA', 'GB', 'IN'] as const

// Must match SHIPPING_METHODS in server/constants.ts. Names and prices come from the server's quote.
export const SHIPPING_METHODS = ['standard', 'express'] as const

export const COUNTRY_NAMES: Record<(typeof COUNTRY_CODES)[number], string> = {
  US: 'United States',
  CA: 'Canada',
  GB: 'United Kingdom',
  IN: 'India',
}

// The text fields of an address, in order. autoComplete lets the browser fill in a saved address;
// the form puts "shipping" or "billing" in front. wide = the field takes the whole row.
export const ADDRESS_FIELDS = [
  { name: 'name', label: 'Full name', autoComplete: 'name', wide: true },
  { name: 'line1', label: 'Address', autoComplete: 'address-line1', wide: true },
  { name: 'line2', label: 'Apartment, suite, etc. (optional)', autoComplete: 'address-line2', wide: true },
  { name: 'city', label: 'City', autoComplete: 'address-level2', wide: false },
  { name: 'state', label: 'State / province (optional)', autoComplete: 'address-level1', wide: false },
  { name: 'postalCode', label: 'Postcode / ZIP', autoComplete: 'postal-code', wide: false },
] as const
