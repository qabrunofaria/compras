// Verificação de conformidade com o JSON Schema — funcionalidade Compra.
// Gerado pelo skill /testar-json-schema-de-apis. Uso: node relatorios/schema-tests.mjs
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSpec, runCheck, writeReport } from 'file:///C:/Users/Faria/.claude/skills/testar-json-schema-de-apis/scripts/schema-lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const spec = loadSpec(path.join(root, 'docs', 'swagger.json'));
const BASE = 'http://localhost:3000';
const AUX = 'http://localhost:3101';
const results = [];
let n = 0;
const check = async (c) => {
  const r = await runCheck({ spec, baseUrl: BASE, id: `CT${String(++n).padStart(2, '0')}`, ...c });
  results.push(r);
  return r;
};

const login = async (email, password) => {
  const res = await fetch(`${BASE}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
  return (await res.json()).token;
};
// Usuários do README.md
const adminToken = await login('admin@compras.com', 'admin123');
const mariaToken = await login('maria@compras.com', 'maria123');
const auth = (t) => ({ Authorization: `Bearer ${t}` });
const unique = Date.now();

// GET /health
await check({ op: 'GET /health', specPath: '/health', method: 'GET', status: 200, scenario: 'API saudável', url: '/health' });
// 503: instância auxiliar com limite de memória de 1 MB (a instância em :3000 não é tocada)
const aux = spawn(process.execPath, ['src/server.js'], { cwd: root, env: { ...process.env, PORT: '3101', HEALTH_MEMORY_LIMIT_MB: '1', LOG_LEVEL: 'error', LOG_DIR: path.join(here, '.aux-logs') }, stdio: 'ignore' });
try {
  for (let i = 0; i < 50; i++) { try { await fetch(`${AUX}/health`); break; } catch { await new Promise((r) => setTimeout(r, 200)); } }
  results.push(await runCheck({ spec, baseUrl: AUX, id: `CT${String(++n).padStart(2, '0')}`, op: 'GET /health', specPath: '/health', method: 'GET', status: 503, scenario: 'API com problemas (instância auxiliar na porta 3101 com HEALTH_MEMORY_LIMIT_MB=1)', url: '/health' }));
} finally { aux.kill(); }

// POST /api/auth/register
await check({ op: 'POST /api/auth/register', specPath: '/auth/register', method: 'POST', status: 201, scenario: 'Usuário criado', url: '/api/auth/register', body: { name: 'Ana Lima', email: `ana.${unique}@compras.com`, password: 'ana12345' } });
await check({ op: 'POST /api/auth/register', specPath: '/auth/register', method: 'POST', status: 400, scenario: 'Dados inválidos (sem password)', url: '/api/auth/register', body: { name: 'Sem Senha', email: `sem.${unique}@compras.com` } });
await check({ op: 'POST /api/auth/register', specPath: '/auth/register', method: 'POST', status: 409, scenario: 'E-mail já cadastrado (maria@compras.com)', url: '/api/auth/register', body: { name: 'Maria', email: 'maria@compras.com', password: 'maria123' } });

// POST /api/auth/login
await check({ op: 'POST /api/auth/login', specPath: '/auth/login', method: 'POST', status: 200, scenario: 'Login realizado', url: '/api/auth/login', body: { email: 'maria@compras.com', password: 'maria123' } });
await check({ op: 'POST /api/auth/login', specPath: '/auth/login', method: 'POST', status: 400, scenario: 'Dados inválidos (sem password)', url: '/api/auth/login', body: { email: 'maria@compras.com' } });
await check({ op: 'POST /api/auth/login', specPath: '/auth/login', method: 'POST', status: 401, scenario: 'Credenciais incorretas', url: '/api/auth/login', body: { email: 'maria@compras.com', password: 'senhaErrada' } });

// GET /api/users/me
await check({ op: 'GET /api/users/me', specPath: '/users/me', method: 'GET', status: 200, scenario: 'Usuário autenticado', url: '/api/users/me', headers: auth(mariaToken) });
await check({ op: 'GET /api/users/me', specPath: '/users/me', method: 'GET', status: 401, scenario: 'Sem token', url: '/api/users/me' });

// GET /api/products
await check({ op: 'GET /api/products', specPath: '/products', method: 'GET', status: 200, scenario: 'Lista de produtos', url: '/api/products' });

// POST /api/products
await check({ op: 'POST /api/products', specPath: '/products', method: 'POST', status: 201, scenario: 'Produto criado (admin)', url: '/api/products', headers: auth(adminToken), body: { name: `Macarrão Espaguete 500g ${unique}`, description: 'Massa de sêmola', price: 4.99, stock: 100 } });
await check({ op: 'POST /api/products', specPath: '/products', method: 'POST', status: 400, scenario: 'Dados inválidos (sem name e price)', url: '/api/products', headers: auth(adminToken), body: { description: 'Sem nome' } });
await check({ op: 'POST /api/products', specPath: '/products', method: 'POST', status: 401, scenario: 'Sem token', url: '/api/products', body: { name: 'X', price: 1 } });
await check({ op: 'POST /api/products', specPath: '/products', method: 'POST', status: 403, scenario: 'Perfil customer sem permissão', url: '/api/products', headers: auth(mariaToken), body: { name: 'X', price: 1 } });

// GET /api/products/{id}
await check({ op: 'GET /api/products/{id}', specPath: '/products/{id}', method: 'GET', status: 200, scenario: 'Produto encontrado (id 1)', url: '/api/products/1' });
await check({ op: 'GET /api/products/{id}', specPath: '/products/{id}', method: 'GET', status: 400, scenario: 'ID inválido', url: '/api/products/abc' });
await check({ op: 'GET /api/products/{id}', specPath: '/products/{id}', method: 'GET', status: 404, scenario: 'Produto inexistente', url: '/api/products/99999' });

// POST /api/purchases
const created = await check({ op: 'POST /api/purchases', specPath: '/purchases', method: 'POST', status: 201, scenario: 'Compra realizada', url: '/api/purchases', headers: auth(mariaToken), body: { items: [{ productId: 1, quantity: 1 }, { productId: 4, quantity: 2 }], paymentMethod: 'pix' } });
await check({ op: 'POST /api/purchases', specPath: '/purchases', method: 'POST', status: 400, scenario: 'Dados inválidos (items vazio)', url: '/api/purchases', headers: auth(mariaToken), body: { items: [], paymentMethod: 'pix' } });
await check({ op: 'POST /api/purchases', specPath: '/purchases', method: 'POST', status: 401, scenario: 'Sem token', url: '/api/purchases', body: { items: [{ productId: 1, quantity: 1 }], paymentMethod: 'pix' } });
await check({ op: 'POST /api/purchases', specPath: '/purchases', method: 'POST', status: 404, scenario: 'Produto inexistente', url: '/api/purchases', headers: auth(mariaToken), body: { items: [{ productId: 99999, quantity: 1 }], paymentMethod: 'pix' } });
await check({ op: 'POST /api/purchases', specPath: '/purchases', method: 'POST', status: 422, scenario: 'Estoque insuficiente (produto 8, estoque 0)', url: '/api/purchases', headers: auth(mariaToken), body: { items: [{ productId: 8, quantity: 1 }], paymentMethod: 'pix' } });

// GET /api/purchases
await check({ op: 'GET /api/purchases', specPath: '/purchases', method: 'GET', status: 200, scenario: 'Compras do usuário', url: '/api/purchases', headers: auth(mariaToken) });
await check({ op: 'GET /api/purchases', specPath: '/purchases', method: 'GET', status: 401, scenario: 'Sem token', url: '/api/purchases' });

// GET /api/purchases/{id} — usa a compra criada no teste 201 (compras do banco não fazem parte dos dados escolhidos)
const purchaseId = created.response?.id ?? 1;
await check({ op: 'GET /api/purchases/{id}', specPath: '/purchases/{id}', method: 'GET', status: 200, scenario: `Compra encontrada (id ${purchaseId}, criada no teste de 201)`, url: `/api/purchases/${purchaseId}`, headers: auth(mariaToken) });
await check({ op: 'GET /api/purchases/{id}', specPath: '/purchases/{id}', method: 'GET', status: 400, scenario: 'ID inválido', url: '/api/purchases/abc', headers: auth(mariaToken) });
await check({ op: 'GET /api/purchases/{id}', specPath: '/purchases/{id}', method: 'GET', status: 401, scenario: 'Sem token', url: `/api/purchases/${purchaseId}` });
await check({ op: 'GET /api/purchases/{id}', specPath: '/purchases/{id}', method: 'GET', status: 404, scenario: 'Compra inexistente', url: '/api/purchases/99999', headers: auth(mariaToken) });

writeReport({
  results,
  file: path.join(here, 'relatorio.html'),
  type: 'html',
  meta: {
    funcionalidade: 'Compra',
    baseUrl: BASE,
    swagger: 'docs/swagger.json (OpenAPI 3.0.3)',
    notes: [
      'Argumentos coletados na sessão interativa: funcionalidade=Compra, swagger=docs/swagger.json, url=http://localhost:3000, dados=Usuários e Produtos, arquivo-dados=README.md, tipo-relatorio=HTML, caminho-relatorio=relatorios/relatorio.html.',
      'O status 503 de GET /health foi provocado numa instância auxiliar (porta 3101, HEALTH_MEMORY_LIMIT_MB=1), desligada ao final.',
      'GET /api/purchases/{id} → 200 consulta a compra criada no teste de 201, porque as compras do banco não fazem parte dos dados escolhidos.',
    ],
  },
});
