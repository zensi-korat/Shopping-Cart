// DummyJSON prices are in US dollars: 9.5 → "$9.50".
export const PRICE_FORMAT = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
