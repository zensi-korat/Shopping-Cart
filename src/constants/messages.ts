// Our own error texts, for when the server can't send one.
export const UNREACHABLE_MESSAGE = "Can't reach the server. Is `npm run server` running?"
export const INVALID_RESPONSE_MESSAGE = 'The server sent data in an unexpected format.'

// What the cart tells the shopper after asking the server for the stock.
export const CART_MESSAGES = {
  removed: (title: string) => `"${title}" is no longer available and was removed from your cart.`,
  lowered: (title: string, stock: number) => `Only ${stock} of "${title}" left, so your cart now has ${stock}.`,
  checkFailed: (message: string) => `Couldn't check the stock in your cart. ${message}`,
  updateFailed: (title: string, message: string) => `Couldn't change "${title}". ${message}`,
}
