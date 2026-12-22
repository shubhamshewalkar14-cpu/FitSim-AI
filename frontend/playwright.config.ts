import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  outputDir: './test-results/playwright',
  timeout: 60_000,
  use: {
    baseURL: 'http://127.0.0.1:5174',
    headless: true,
  },
  webServer: [
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 5174 --strictPort',
      url: 'http://127.0.0.1:5174',
      reuseExistingServer: false,
      env: { VITE_API_BASE_URL: 'http://127.0.0.1:8001/api/v1', VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' },
    },
    {
      command: process.platform === 'win32'
        ? '.venv\\Scripts\\python.exe -m tests.run_e2e_server'
        : 'python -m tests.run_e2e_server',
      cwd: '../backend',
      url: 'http://127.0.0.1:8001/api/v1/health',
      reuseExistingServer: false,
    },
  ],
});
