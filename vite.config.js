import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    svelte(),
    {
      name: 'strict-csp',
      apply: 'build',
      transformIndexHtml(html) {
        return html.replace("style-src 'self' 'unsafe-inline';", "style-src 'self';")
      }
    }
  ],
  base: '/global-countdown/',
})
