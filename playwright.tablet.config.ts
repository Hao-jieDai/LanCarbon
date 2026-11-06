import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/tablet-e2e', workers: 1, timeout: 90000,
  use: { channel: 'msedge', viewport: { width: 1440, height: 960 }, trace: 'retain-on-failure' },
  webServer: { command: 'node scripts/serve-tablet-validation.cjs', url: 'http://127.0.0.1:5178/tablet.html', reuseExistingServer: false, timeout: 20000 }
});
