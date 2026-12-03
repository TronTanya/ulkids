/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string
  readonly VITE_2GIS_MAP_KEY?: string
  readonly VITE_2GIS_STYLE_ID?: string
  /** When "true", enables Demo Mode bonus top-ups and pay rewards. */
  readonly VITE_DEMO_MODE?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
