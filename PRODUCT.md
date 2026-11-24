# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary: shoppers.** Design every shopper screen as if for a real customer of an online general store: they
  browse the catalogue, open a product, add items to the cart, and pay. This is a learning project, but the screens are
  built for this pretend shopper, not for the developer.
- **Secondary: the shop's admin.** The person who runs the store creates, edits, restocks and deletes products in
  `/admin`.
- Shoppers on phones are a first-class case, not an afterthought.

## Product Purpose

An online general store, built step by step so its developer can learn React (the `LEARN-*.md` notes record each
step). The goal is a shop that works end to end, from browsing to a paid order, while every concept stays easy to
explain.

Success: a shopper can find a product, build a cart and finish a Stripe test checkout without friction, and the admin
can manage the catalogue. The code stays a clear teaching example.

## Positioning

A general all-categories store (beauty, groceries, furniture, phones and more, as DummyJSON provides). It has no
special market position; it is a realistic, ordinary shop.

## Operating Context

- Shopper flow: catalogue (`/`, infinite scroll) → product page (`/products/:id`) → cart (`/cart`) → Stripe Checkout
  (planned, step 9) → success / cancel pages (planned).
- Admin flow: product table (`/admin/products`) → new product / edit product forms, stock changes, delete with a
  confirmation dialog.
- The cart lives on the shopper's device (Redux, saved to `localStorage`); there are no user accounts.

## Capabilities and Constraints

- Products come from DummyJSON, loaded once when the server starts. The server keeps all data in memory, so a restart
  resets every change.
- Prices are USD (DummyJSON prices).
- Stripe runs in test mode only; no real payments.
- No accounts, no login, no admin protection: `/admin` is open to anyone.
- Stack is fixed by the codebase (see `CLAUDE.md`): React, shadcn/ui, Tailwind v4.

## Brand Commitments

- **Name: Basket & Co.** Used in the header, the browser tab title and the footer. No logo exists; a lucide icon plus
  the name is the mark.
- **Warm and friendly.** Softer, warmer colours and rounder shapes, with a clear, kind voice. It's done only through
  the theme tokens in `src/index.css` (and the font), so every shadcn component follows. Components stay stock
  shadcn (radix-nova, lucide icons).
- Both light and dark themes must work (a theme Context is planned for step 10).

## Evidence on Hand

- Product data (names, descriptions, prices, ratings, stock, images) from DummyJSON.
- No logo, no testimonials, reviews of the store, customers or sales figures exist. Do not invent them.

## Product Principles

1. The shopper path comes first: browse, cart and pay must stay fast and obvious.
2. Show the server's real state and errors, not invented messages.
3. Phone and desktop are equal; every screen works at both sizes.
4. Accessible by default: meets WCAG 2.2 AA.
5. Simple over clever: the code is a teaching example, so design must not demand complexity the learning step
   doesn't need.

## Accessibility & Inclusion

WCAG 2.2 AA is required: colour contrast, full keyboard use, and correct labels for screen readers, in both light and
dark themes.
