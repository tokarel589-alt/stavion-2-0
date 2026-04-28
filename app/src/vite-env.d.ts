/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Volitelný výchozí Stripe Price ID pro onboarding (např. z app/.env.production). */
  readonly VITE_DEFAULT_STRIPE_PRICE_ID?: string;
  /** `true` = ke zprávám z callable připojit Firebase kód chyby (nad rámec DEV). */
  readonly VITE_SHOW_ERROR_DETAILS?: string;
}
