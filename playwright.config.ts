import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  use: { baseURL: 'http://127.0.0.1:4174/datahub-prototype/' },
  webServer: {
    // Run independently of an open manual preview on the default Vite port.
    command: 'npm run preview -- --host 127.0.0.1 --port 4174 --strictPort --bypass-lock --base /datahub-prototype/',
    url: 'http://127.0.0.1:4174/datahub-prototype/',
  },
})
