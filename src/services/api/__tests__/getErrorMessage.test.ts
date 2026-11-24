import { describe, expect, it } from 'vitest'
import { ApiError } from '../ApiError'
import { getErrorMessage } from '../getErrorMessage'

describe('getErrorMessage()', () => {
  it("shows the server's own message", () => {
    expect(getErrorMessage(new ApiError(404, 'Product 7 not found'))).toBe('Product 7 not found')
  })

  it('shows our network message as it is', () => {
    const err = new ApiError(0, "Can't reach the server. Is `npm run server` running?")
    expect(getErrorMessage(err)).toBe("Can't reach the server. Is `npm run server` running?")
  })

  it('hides technical text from non-API errors (bugs in our code)', () => {
    expect(getErrorMessage(new TypeError("Cannot read properties of undefined (reading 'x')"))).toBe(
      'Something went wrong. Please try again.',
    )
  })
})
