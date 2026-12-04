// Verificação de conformidade das respostas da API de Compras com o JSON Schema do Swagger.
// Uso: node testes-json-schema/schema-tests-html.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const spec = JSON.parse(readFileSync(path.join(root, 'docs', 'swagger.json'), 'utf8'));
const BASE = 'http://localhost:3000';

// ---------- resolução de $ref ----------
const getRef = (ref) => ref.replace(/^#\//, '').split('/').reduce((o, k) => o[k], spec);
function deref(node) {
  if (Array.isArray(node)) return node.map(deref);
  if (node && typeof node === 'object') {
    if (node.$ref) return deref(getRef(node.$ref));
    return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, deref(v)]));
  }
  return node;
}
function expectedSchema(specPath, method, status) {
  let resp = spec.paths[specPath][method].responses[String(status)];
  if (!resp) return null;
  if (resp.$ref) resp = getRef(resp.$ref);
  return deref(resp.content['application/json'].schema);
}

// ---------- validador JSON Schema (subconjunto OpenAPI 3.0 usado no swagger) ----------
const FORMATS = {
  'date-time': (v) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/.test(v) && !isNaN(Date.parse(v)),
  email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
  uuid: (v) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v),
  float: () => true,
};
const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v);
function typeMatches(t, v) {
  const a = typeOf(v);
  return t === a || (t === 'number' && a === 'integer');
}
function validate(schema, value, p = '$', errors = [], notes = []) {
  if (schema.oneOf) {
    const matches = schema.oneOf.filter((s) => validate(s, value, p, [], []).errors.length === 0).length;
    if (matches !== 1) errors.push(`${p}: deveria satisfazer exatamente 1 opção de oneOf, satisfez ${matches} (valor do tipo ${typeOf(value)})`);
    return { errors, notes };
  }
  if (schema.type && !typeMatches(schema.type, value)) {
    if (value === null && schema.nullable) return { errors, notes };
    errors.push(`${p}: tipo esperado "${schema.type}", recebido "${typeOf(value)}" (${JSON.stringify(value)})`);
    return { errors, notes };
  }
  if (schema.enum && !schema.enum.includes(value)) errors.push(`${p}: valor ${JSON.stringify(value)} fora do enum ${JSON.stringify(schema.enum)}`);
  if (schema.format && typeof value === 'string' && FORMATS[schema.format] && !FORMATS[schema.format](value))
    errors.push(`${p}: valor ${JSON.stringify(value)} não atende ao format "${schema.format}"`);
  if (typeof value === 'number' && schema.minimum !== undefined && value < schema.minimum)
    errors.push(`${p}: valor ${value} menor que minimum ${schema.minimum}`);
  if (schema.type === 'object' && value && typeof value === 'object') {
    for (const r of schema.required || []) if (!(r in value)) errors.push(`${p}: propriedade obrigatória "${r}" ausente`);
    const props = schema.properties || {};
    for (const [k, s] of Object.entries(props)) {
      if (k in value) validate(s, value[k], `${p}.${k}`, errors, notes);
      else if (!(schema.required || []).includes(k)) notes.push(`${p}: propriedade "${k}" declarada no schema não veio na resposta`);
    }
    if (schema.properties) {
      for (const k of Object.keys(value)) {
        if (!(k in props)) {
          if (schema.additionalProperties === false) errors.push(`${p}: propriedade "${k}" não permitida`);
          else notes.push(`${p}: propriedade "${k}" retornada mas não declarada no schema`);
        }
      }
    }
  }
  if (schema.type === 'array' && Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) errors.push(`${p}: array com ${value.length} itens, minItems ${schema.minItems}`);
    if (schema.items) value.forEach((it, i) => validate(schema.items, it, `${p}[${i}]`, errors, notes));
  }
  return { errors, notes };
}

// ---------- cliente HTTP ----------
async function send({ method, url, headers = {}, body, base = BASE }) {
  const h = { ...headers };
  if (body !== undefined) h['Content-Type'] = 'application/json';
  const res = await fetch(base + url, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let json; let parseError = null;
  try { json = JSON.parse(text); } catch (e) { parseError = e.message; }
  return { status: res.status, contentType: res.headers.get('content-type'), text, json, parseError };
}
const login = async (email, password) => (await send({ method: 'POST', url: '/api/auth/login', body: { email, password } })).json.token;

// ---------- casos de teste ----------
const results = [];
let n = 0;
async function check({ op, specPath, method, status, scenario, req, base }) {
  const id = `CT${String(++n).padStart(2, '0')}`;
  const schema = expectedSchema(specPath, method.toLowerCase(), status);
  const res = await send({ ...req, method, base });
  const errors = [];
  let notes = [];
  if (res.status !== status) errors.push(`Status recebido ${res.status} difere do esperado ${status}; o corpo foi validado contra o schema de ${status}`);
  if (!res.contentType || !res.contentType.includes('application/json')) errors.push(`Content-Type "${res.contentType}" não é application/json`);
  if (res.parseError) errors.push(`Corpo não é JSON válido: ${res.parseError}`);
  else {
    const v = validate(schema, res.json);
    errors.push(...v.errors);
    notes = v.notes;
  }
  const shownHeaders = { ...(req.headers || {}) };
  if (shownHeaders.Authorization) shownHeaders.Authorization = shownHeaders.Authorization.replace(/(Bearer\s+)(.{12}).+/, '$1$2…');
  if (req.body !== undefined) shownHeaders['Content-Type'] = 'application/json';
  results.push({
    id, op, status, scenario, receivedStatus: res.status,
    request: { method, url: (base || BASE) + req.url, headers: shownHeaders, body: req.body },
    schema, response: res.parseError ? res.text : res.json, errors, notes, ok: errors.length === 0,
  });
  console.log(`${id} ${op} [${status}] -> ${res.status} ${errors.length ? 'FALHA' : 'OK'}`);
}

const adminToken = await login('admin@compras.com', 'admin123');
const mariaToken = await login('maria@compras.com', 'maria123');
const auth = (t) => ({ Authorization: `Bearer ${t}` });
const unique = Date.now();

// GET /health
await check({ op: 'GET /health', specPath: '/health', method: 'GET', status: 200, scenario: 'API saudável', req: { url: '/health' } });

// 503 só ocorre com a API degradada: sobe uma instância auxiliar com limite de memória de 1 MB
const aux = spawn(process.execPath, ['src/server.js'], { cwd: root, env: { ...process.env, PORT: '3101', HEALTH_MEMORY_LIMIT_MB: '1', LOG_LEVEL: 'error' }, stdio: 'ignore' });
try {
  for (let i = 0; i < 50; i++) { try { await fetch('http://localhost:3101/health'); break; } catch { await new Promise((r) => setTimeout(r, 200)); } }
  await check({ op: 'GET /health', specPath: '/health', method: 'GET', status: 503, scenario: 'API com problemas (instância auxiliar na porta 3101 com HEALTH_MEMORY_LIMIT_MB=1)', req: { url: '/health' }, base: 'http://localhost:3101' });
} finally { aux.kill(); }

// POST /api/auth/register
const P = (s) => ({ specPath: s });
await check({ op: 'POST /api/auth/register', ...P('/auth/register'), method: 'POST', status: 201, scenario: 'Usuário criado', req: { url: '/api/auth/register', body: { name: 'Ana Lima', email: `ana.${unique}@compras.com`, password: 'ana12345' } } });
await check({ op: 'POST /api/auth/register', ...P('/auth/register'), method: 'POST', status: 400, scenario: 'Dados inválidos (sem password)', req: { url: '/api/auth/register', body: { name: 'Sem Senha', email: `sem.${unique}@compras.com` } } });
await check({ op: 'POST /api/auth/register', ...P('/auth/register'), method: 'POST', status: 409, scenario: 'E-mail já cadastrado', req: { url: '/api/auth/register', body: { name: 'Maria', email: 'maria@compras.com', password: 'maria123' } } });

// POST /api/auth/login
await check({ op: 'POST /api/auth/login', ...P('/auth/login'), method: 'POST', status: 200, scenario: 'Login realizado', req: { url: '/api/auth/login', body: { email: 'maria@compras.com', password: 'maria123' } } });
await check({ op: 'POST /api/auth/login', ...P('/auth/login'), method: 'POST', status: 400, scenario: 'Dados inválidos (sem password)', req: { url: '/api/auth/login', body: { email: 'maria@compras.com' } } });
await check({ op: 'POST /api/auth/login', ...P('/auth/login'), method: 'POST', status: 401, scenario: 'Credenciais incorretas', req: { url: '/api/auth/login', body: { email: 'maria@compras.com', password: 'senhaErrada' } } });

// GET /api/users/me
await check({ op: 'GET /api/users/me', ...P('/users/me'), method: 'GET', status: 200, scenario: 'Usuário autenticado', req: { url: '/api/users/me', headers: auth(mariaToken) } });
await check({ op: 'GET /api/users/me', ...P('/users/me'), method: 'GET', status: 401, scenario: 'Sem token', req: { url: '/api/users/me' } });

// GET /api/products
await check({ op: 'GET /api/products', ...P('/products'), method: 'GET', status: 200, scenario: 'Lista de produtos', req: { url: '/api/products' } });

// POST /api/products
await check({ op: 'POST /api/products', ...P('/products'), method: 'POST', status: 201, scenario: 'Produto criado (admin)', req: { url: '/api/products', headers: auth(adminToken), body: { name: `Macarrão Espaguete 500g ${unique}`, description: 'Massa de sêmola', price: 4.99, stock: 100 } } });
await check({ op: 'POST /api/products', ...P('/products'), method: 'POST', status: 400, scenario: 'Dados inválidos (sem name e price)', req: { url: '/api/products', headers: auth(adminToken), body: { description: 'Sem nome' } } });
await check({ op: 'POST /api/products', ...P('/products'), method: 'POST', status: 401, scenario: 'Sem token', req: { url: '/api/products', body: { name: 'X', price: 1 } } });
await check({ op: 'POST /api/products', ...P('/products'), method: 'POST', status: 403, scenario: 'Perfil customer sem permissão', req: { url: '/api/products', headers: auth(mariaToken), body: { name: 'X', price: 1 } } });

// GET /api/products/{id}
await check({ op: 'GET /api/products/{id}', ...P('/products/{id}'), method: 'GET', status: 200, scenario: 'Produto encontrado', req: { url: '/api/products/1' } });
await check({ op: 'GET /api/products/{id}', ...P('/products/{id}'), method: 'GET', status: 400, scenario: 'ID inválido', req: { url: '/api/products/abc' } });
await check({ op: 'GET /api/products/{id}', ...P('/products/{id}'), method: 'GET', status: 404, scenario: 'Produto inexistente', req: { url: '/api/products/99999' } });

// POST /api/purchases
await check({ op: 'POST /api/purchases', ...P('/purchases'), method: 'POST', status: 201, scenario: 'Compra realizada', req: { url: '/api/purchases', headers: auth(mariaToken), body: { items: [{ productId: 1, quantity: 1 }, { productId: 4, quantity: 2 }], paymentMethod: 'pix' } } });
await check({ op: 'POST /api/purchases', ...P('/purchases'), method: 'POST', status: 400, scenario: 'Dados inválidos (items vazio)', req: { url: '/api/purchases', headers: auth(mariaToken), body: { items: [], paymentMethod: 'pix' } } });
await check({ op: 'POST /api/purchases', ...P('/purchases'), method: 'POST', status: 401, scenario: 'Sem token', req: { url: '/api/purchases', body: { items: [{ productId: 1, quantity: 1 }], paymentMethod: 'pix' } } });
await check({ op: 'POST /api/purchases', ...P('/purchases'), method: 'POST', status: 404, scenario: 'Produto inexistente', req: { url: '/api/purchases', headers: auth(mariaToken), body: { items: [{ productId: 99999, quantity: 1 }], paymentMethod: 'pix' } } });
await check({ op: 'POST /api/purchases', ...P('/purchases'), method: 'POST', status: 422, scenario: 'Estoque insuficiente (produto 8, estoque 0)', req: { url: '/api/purchases', headers: auth(mariaToken), body: { items: [{ productId: 8, quantity: 1 }], paymentMethod: 'pix' } } });

// GET /api/purchases
await check({ op: 'GET /api/purchases', ...P('/purchases'), method: 'GET', status: 200, scenario: 'Compras do usuário', req: { url: '/api/purchases', headers: auth(mariaToken) } });
await check({ op: 'GET /api/purchases', ...P('/purchases'), method: 'GET', status: 401, scenario: 'Sem token', req: { url: '/api/purchases' } });

// GET /api/purchases/{id}
await check({ op: 'GET /api/purchases/{id}', ...P('/purchases/{id}'), method: 'GET', status: 200, scenario: 'Compra encontrada (compra 1 da Maria)', req: { url: '/api/purchases/1', headers: auth(mariaToken) } });
await check({ op: 'GET /api/purchases/{id}', ...P('/purchases/{id}'), method: 'GET', status: 400, scenario: 'ID inválido', req: { url: '/api/purchases/abc', headers: auth(mariaToken) } });
await check({ op: 'GET /api/purchases/{id}', ...P('/purchases/{id}'), method: 'GET', status: 401, scenario: 'Sem token', req: { url: '/api/purchases/1' } });
await check({ op: 'GET /api/purchases/{id}', ...P('/purchases/{id}'), method: 'GET', status: 404, scenario: 'Compra inexistente', req: { url: '/api/purchases/99999', headers: auth(mariaToken) } });

// ---------- relatório HTML ----------
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const pre = (v) => `<pre>${esc(typeof v === 'string' ? v : JSON.stringify(v, null, 2))}</pre>`;
const passed = results.filter((r) => r.ok).length;
const withNotes = results.filter((r) => r.notes.length).length;
const reqText = (r) => `${r.method} ${r.url}\n${Object.entries(r.headers).map(([k, v]) => `${k}: ${v}`).join('\n')}${r.body !== undefined ? `\n\n${JSON.stringify(r.body, null, 2)}` : ''}`;
const runAt = new Date().toISOString();

const html = `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Relatório de conformidade com JSON Schema — API de Compras</title>
<style>
:root{--ok:#1a7f37;--bad:#cf222e;--warn:#9a6700;--bg:#f6f8fa;--bd:#d0d7de}
body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;margin:0;color:#1f2328;background:#fff}
main{max-width:1200px;margin:0 auto;padding:32px 24px}
h1{font-size:26px;margin:0 0 8px}h2{font-size:20px;margin:32px 0 12px}
.meta{color:#59636e;font-size:14px;line-height:1.6}
.cards{display:flex;gap:12px;margin:20px 0}.card{border:1px solid var(--bd);border-radius:8px;padding:12px 18px;min-width:140px}
.card b{display:block;font-size:26px}.card span{color:#59636e;font-size:13px}
table{border-collapse:collapse;width:100%;font-size:14px}th,td{border:1px solid var(--bd);padding:6px 10px;text-align:left;vertical-align:top}
th{background:var(--bg)}code{font-family:ui-monospace,Consolas,monospace;font-size:13px}
.ok{color:var(--ok);font-weight:600}.bad{color:var(--bad);font-weight:600}.warn{color:var(--warn)}
details{border:1px solid var(--bd);border-radius:8px;margin:10px 0}summary{cursor:pointer;padding:10px 14px;background:var(--bg);border-radius:8px;font-weight:600}
details[open] summary{border-bottom:1px solid var(--bd);border-radius:8px 8px 0 0}
.body{padding:12px 14px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
@media(max-width:900px){.grid{grid-template-columns:1fr}}
h4{margin:10px 0 6px;font-size:14px}pre{background:var(--bg);border:1px solid var(--bd);border-radius:6px;padding:10px;overflow:auto;max-height:420px;font-size:12.5px;margin:0}
ul{margin:4px 0;padding-left:20px;font-size:14px}
</style></head><body><main>
<h1>Relatório de conformidade com o JSON Schema — API de Compras</h1>
<div class="meta">
Execução: ${esc(runAt)}<br>
Alvo: <code>${BASE}</code><br>
Especificação: <code>docs/swagger.json</code> (OpenAPI ${esc(spec.openapi)}). O caminho informado, <code>src/docs/swagger.json</code>, não existe no projeto.<br>
Escopo: só a validação do corpo de cada resposta contra o schema declarado para a operação (verbo + endpoint) e o status code. Nenhuma outra técnica de teste foi aplicada.<br>
Critérios que reprovam: status diferente do esperado, Content-Type que não seja JSON, e violações de <code>type</code> (integer × number), <code>enum</code>, <code>format</code> (date-time, email, uuid), <code>oneOf</code>, <code>required</code>, <code>minimum</code>, <code>minItems</code>, <code>items</code> e <code>additionalProperties</code>.
Campos a mais ou a menos aparecem como <span class="warn">observações</span>: o swagger não declara <code>required</code> nem <code>additionalProperties: false</code> nos schemas de resposta, então eles não violam o contrato.
</div>
<div class="cards">
<div class="card"><b>${results.length}</b><span>verificações</span></div>
<div class="card"><b class="ok">${passed}</b><span>em conformidade</span></div>
<div class="card"><b class="bad">${results.length - passed}</b><span>fora de conformidade</span></div>
<div class="card"><b class="warn">${withNotes}</b><span>com observações</span></div>
</div>
<h2>Resumo</h2>
<table><thead><tr><th>ID</th><th>Operação</th><th>Status esperado</th><th>Status recebido</th><th>Cenário</th><th>Resultado</th></tr></thead><tbody>
${results.map((r) => `<tr><td><a href="#${r.id}">${r.id}</a></td><td><code>${esc(r.op)}</code></td><td>${r.status}</td><td>${r.receivedStatus}</td><td>${esc(r.scenario)}</td><td class="${r.ok ? 'ok' : 'bad'}">${r.ok ? '✔ Conforme' : '✘ Não conforme'}${r.notes.length ? ` <span class="warn">(${r.notes.length} obs.)</span>` : ''}</td></tr>`).join('\n')}
</tbody></table>
<h2>Detalhes</h2>
${results.map((r) => `<details id="${r.id}"${r.ok ? '' : ' open'}><summary><span class="${r.ok ? 'ok' : 'bad'}">${r.ok ? '✔' : '✘'}</span> ${r.id} — <code>${esc(r.op)}</code> → ${r.status} · ${esc(r.scenario)}</summary><div class="body">
<h4>1) Requisição enviada</h4>${pre(reqText(r.request))}
<div class="grid"><div><h4>2) JSON Schema esperado (status ${r.status})</h4>${pre(r.schema)}</div>
<div><h4>3) Corpo da resposta (status ${r.receivedStatus})</h4>${pre(r.response)}</div></div>
<h4>4) Possíveis erros identificados</h4>${r.errors.length ? `<ul class="bad">${r.errors.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>` : '<p class="ok">Nenhum erro: o corpo está em conformidade com o schema.</p>'}
${r.notes.length ? `<h4 class="warn">Observações (não violam o schema)</h4><ul class="warn">${r.notes.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}
</div></details>`).join('\n')}
</main></body></html>`;

writeFileSync(path.join(here, 'relatorio.html'), html, 'utf8');
console.log(`\n${passed}/${results.length} em conformidade. Relatório: ${path.join(here, 'relatorio.html')}`);
