/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_NAME?: string;
  readonly VITE_STUDENT_NAME?: string;
  readonly VITE_STUDENT_INFO?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
