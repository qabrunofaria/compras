// Sobe uma instância auxiliar e degradada da API (limite de memória mínimo) para provocar o 503 do /health.
// A instância principal (BASE_URL) não é afetada.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { env, ROOT } from './env.mjs';

export async function iniciarInstanciaDegradada() {
  const baseUrl = `http://localhost:${env.auxPort}`;
  const processo = spawn(process.execPath, [path.join(ROOT, 'src', 'server.js')], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(env.auxPort), HEALTH_MEMORY_LIMIT_MB: env.auxHealthMemoryLimitMb, LOG_LEVEL: 'error' },
    stdio: 'ignore',
  });
  for (let i = 0; i < 50; i++) {
    try { await fetch(`${baseUrl}/health`); return { baseUrl, parar: () => processo.kill() }; } catch { await new Promise((r) => setTimeout(r, 200)); }
  }
  processo.kill();
  throw new Error(`A instância auxiliar não respondeu em ${baseUrl}`);
}
