import { defineConfig } from 'vitest/config';

// Testes unitários do FRONT (Vitest). Arquivos ficam ao lado do código (`src/**/*.test.ts(x)`).
export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
  },
});
