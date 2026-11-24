// The ONE place the app reads env variables (set in .env, see .env.example).
// Everything else imports `env` from here, so settings and defaults live together.

export const env = {
  // Shown in the header, the footer and the home page. The tab title is in index.html (static HTML can't import this).
  appName: import.meta.env.VITE_APP_NAME || 'Basket & Co.',
}
