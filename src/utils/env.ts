import type { AppConfig } from '../types/task';

export function getAppConfig(): AppConfig {
  return {
    appName: import.meta.env.VITE_APP_NAME?.trim() || 'TugasNaila',
    studentName: import.meta.env.VITE_STUDENT_NAME?.trim() || 'Naila Ramadhani',
    studentInfo:
      import.meta.env.VITE_STUDENT_INFO?.trim() || 'NIM: 1247050026 • Kelas: C',
    isProduction: import.meta.env.PROD,
  };
}
