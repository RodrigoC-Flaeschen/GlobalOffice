import { defineConfig, devices } from '@playwright/test';

// As datas que os testes montam ("hoje", "ontem", prazos) seguem o mesmo fuso do
// navegador e do sistema. Sem isso, depois das 21h o CI (UTC) já está no dia seguinte.
process.env.TZ = 'America/Sao_Paulo';

/**
 * Testes E2E do Global Office.
 * Por padrão rodam contra o ambiente de homologação local (docker compose up),
 * em http://localhost:8080. Para outro endereço: BASE_URL=https://... npm test
 */
export default defineConfig({
  testDir: './tests',
  // Cria os clientes de demonstração pela API antes dos testes (a homologação nasce vazia).
  globalSetup: './preparar-clientes.ts',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI
    ? [['list'], ['html', { open: 'never' }], ['json', { outputFile: 'test-results/resultado.json' }]]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.BASE_URL ?? 'http://localhost:8080',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: process.env.CI ? 'retain-on-failure' : 'off',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Permite usar um Chrome já instalado (ex.: PW_CHROME_PATH=/usr/bin/google-chrome)
        ...(process.env.PW_CHROME_PATH
          ? { launchOptions: { executablePath: process.env.PW_CHROME_PATH } }
          : {}),
      },
    },
  ],
});
