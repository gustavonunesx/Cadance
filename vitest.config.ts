import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Cada worker carrega um PGlite (WASM) e pede cerca de 1 GB de memória comprometida. Com os workers padrão
    // (núcleos − 1) uma máquina de 8 GB estourava (OOM) e derrubava a suíte inteira; e com um programa pesado aberto
    // (um jogo chega a 15 GB comprometidos) sobra menos de 2 GB e nem 2 workers cabem. Com 1 worker a suíte leva cerca
    // de 100 s e cabe; com memória sobrando, `npm run test '--' --maxWorkers=4` é bem mais rápido. Os prazos maiores
    // cobrem a subida do PGlite quando falta memória (o teste de banco fora do ar cria um dentro do próprio corpo).
    maxWorkers: 1,
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
