// Abre o Vitest a partir do caminho canônico do projeto. No Windows o terminal pode entregar a unidade em
// minúscula (`c:\...`, comum no VS Code): o vite-node usa essa grafia num lado e `C:` no outro, e os `vi.mock`
// deixam de casar com os imports. Só dá para corrigir antes de o Vitest carregar, daí o processo novo.
import { spawnSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { join } from 'node:path';

const root = realpathSync.native(process.cwd());
const vitest = join(root, 'node_modules', 'vitest', 'vitest.mjs');
const { status } = spawnSync(process.execPath, [vitest, ...process.argv.slice(2)], { cwd: root, stdio: 'inherit' });
process.exit(status ?? 1);
