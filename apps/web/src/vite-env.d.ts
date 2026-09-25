/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_GOOGLE_CLIENT_ID?: string;
  readonly VITE_API_URL?: string;
  readonly VITE_CLIMATE_URL?: string;
  readonly VITE_ET_URL?: string;
  readonly VITE_HYDRO_URL?: string;
  readonly VITE_ADVISORY_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
