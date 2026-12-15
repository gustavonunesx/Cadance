import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Cada worker carrega um PGlite (WASM). Com os workers padrão (núcleos − 1), uma máquina de 8 GB sem memória
    // sobrando estourava (OOM) e derrubava a suíte inteira; com 4 ainda havia estouro de tempo. Os prazos maiores
    // cobrem a subida do PGlite quando falta memória (o teste de banco fora do ar cria um dentro do próprio corpo).
    maxWorkers: 2,
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
