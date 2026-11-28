import { defineConfig } from 'vite';

export default defineConfig({
  // Menggunakan relative base path agar mudah di-deploy di root domain (Vercel/Netlify)
  // maupun subpath (seperti GitHub Pages: https://username.github.io/nama-repo/).
  base: './',
});
