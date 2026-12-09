/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/vanillajs" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  /** The publishable (anon) key: public by design, Row Level Security protects the data. */
  readonly VITE_SUPABASE_ANON_KEY: string;
  /** Web Push public key, from `npm run secrets:tick` in Rae Hub. Needed to enable notifications. */
  readonly VITE_VAPID_PUBLIC_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
