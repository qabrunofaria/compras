// Carrega as variáveis de ambiente do arquivo .env da raiz do projeto.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
dotenv.config({ path: path.join(ROOT, '.env'), quiet: true });

function obrigatoria(nome) {
  const valor = process.env[nome];
  if (!valor) throw new Error(`Variável de ambiente ${nome} não definida. Confira o arquivo .env (modelo em .env.example).`);
  return valor;
}

export const env = {
  baseUrl: obrigatoria('BASE_URL').replace(/\/$/, ''),
  swaggerPath: path.resolve(ROOT, obrigatoria('SWAGGER_PATH')),
  admin: { email: obrigatoria('ADMIN_EMAIL'), password: obrigatoria('ADMIN_PASSWORD') },
  customer: { email: obrigatoria('CUSTOMER_EMAIL'), password: obrigatoria('CUSTOMER_PASSWORD') },
  auxPort: Number(process.env.AUX_PORT || 3101),
  auxHealthMemoryLimitMb: process.env.AUX_HEALTH_MEMORY_LIMIT_MB || '1',
};
