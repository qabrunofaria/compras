import fs from 'node:fs';

const SPEC = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const OUT = process.argv[3];
const ROOT = 'http://localhost:3000';
const API = ROOT + '/api';
const HEALTH_DOWN_URL = process.argv[4]; // optional second instance for 503

// ---------- validator ----------
function resolve(ref) {
  return ref.replace('#/', '').split('/').reduce((o, k) => o[k], SPEC);
}
function deref(s) { while (s && s.$ref) s = resolve(s.$ref); return s; }
const FORMATS = {
  'date-time': v => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/.test(v) && !isNaN(Date.parse(v)),
  email: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
  uuid: v => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v),
  float: () => true,
};
function typeOf(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  if (typeof v === 'number') return Number.isInteger(v) ? 'integer' : 'number';
  return typeof v;
}
// errors = violations of the schema; notes = fields returned but not declared
function validate(schema, v, path, errors, notes) {
  schema = deref(schema);
  if (!schema) return;
  if (schema.oneOf) {
    const ok = schema.oneOf.filter(s => { const e = []; validate(s, v, path, e, []); return e.length === 0; });
    if (ok.length !== 1) errors.push(`${path}: deveria corresponder a exatamente 1 opção de oneOf, corresponde a ${ok.length}`);
    return;
  }
  if (schema.type) {
    const t = typeOf(v);
    const okType = t === schema.type || (schema.type === 'number' && t === 'integer');
    if (!okType) { errors.push(`${path}: tipo esperado "${schema.type}", recebido "${t}" (${JSON.stringify(v)})`); return; }
  }
  if (schema.enum && !schema.enum.includes(v)) errors.push(`${path}: valor ${JSON.stringify(v)} fora do enum [${schema.enum.join(', ')}]`);
  if (schema.format && typeof v === 'string' && FORMATS[schema.format] && !FORMATS[schema.format](v))
    errors.push(`${path}: valor ${JSON.stringify(v)} não respeita format "${schema.format}"`);
  if (typeof v === 'number' && schema.minimum !== undefined && v < schema.minimum) errors.push(`${path}: ${v} < minimum ${schema.minimum}`);
  if (Array.isArray(v)) {
    if (schema.minItems !== undefined && v.length < schema.minItems) errors.push(`${path}: menos itens que minItems ${schema.minItems}`);
    if (schema.items) v.forEach((x, i) => validate(schema.items, x, `${path}[${i}]`, errors, notes));
  }
  if (typeOf(v) === 'object') {
    for (const r of schema.required || []) if (!(r in v)) errors.push(`${path}: propriedade obrigatória "${r}" ausente`);
    if (schema.properties) {
      for (const [k, s] of Object.entries(schema.properties)) if (k in v) validate(s, v[k], `${path}.${k}`, errors, notes);
      for (const k of Object.keys(v)) if (!(k in schema.properties)) notes.push(`${path}.${k}: propriedade retornada mas não declarada no schema`);
      for (const k of Object.keys(schema.properties)) if (!(k in v)) notes.push(`${path}.${k}: propriedade declarada no schema mas ausente na resposta`);
    }
  }
}
function expandSchema(s, seen = new Set()) {
  if (s && typeof s === 'object') {
    if (s.$ref) { if (seen.has(s.$ref)) return s; const n = new Set(seen); n.add(s.$ref); return expandSchema(resolve(s.$ref), n); }
    if (Array.isArray(s)) return s.map(x => expandSchema(x, seen));
    return Object.fromEntries(Object.entries(s).filter(([k]) => k !== 'example').map(([k, x]) => [k, expandSchema(x, seen)]));
  }
  return s;
}
function responseSchema(path, method, status) {
  let r = SPEC.paths[path][method].responses[String(status)];
  r = deref(r);
  return r.content['application/json'].schema;
}

// ---------- http ----------
async function call({ method, url, headers = {}, body, rawBody }) {
  const h = { ...headers };
  let payload;
  if (rawBody !== undefined) { payload = rawBody; h['Content-Type'] = 'application/json'; }
  else if (body !== undefined) { payload = JSON.stringify(body); h['Content-Type'] = 'application/json'; }
  const res = await fetch(url, { method, headers: h, body: payload });
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { json = undefined; }
  return { status: res.status, contentType: res.headers.get('content-type'), text, json };
}

const results = [];
async function test(id, op, specPath, method, expectedStatus, req, label) {
  const res = await call(req);
  const schema = responseSchema(specPath, method, expectedStatus);
  const errors = [], notes = [];
  if (res.status !== expectedStatus) errors.push(`Status esperado ${expectedStatus}, recebido ${res.status} (schema não pôde ser verificado para o status alvo)`);
  if (!res.contentType || !res.contentType.includes('application/json')) errors.push(`Content-Type esperado application/json, recebido "${res.contentType}"`);
  if (res.json === undefined) errors.push('Corpo da resposta não é um JSON válido');
  else if (res.status === expectedStatus) validate(schema, res.json, '$', errors, notes);
  const shownHeaders = { ...(req.headers || {}) };
  if (shownHeaders.Authorization) shownHeaders.Authorization = shownHeaders.Authorization.replace(/Bearer (\S{12})\S+/, 'Bearer $1…');
  results.push({
    id, op, label, expectedStatus,
    request: { method: req.method, url: req.url, headers: shownHeaders, body: req.rawBody ?? req.body },
    schema: expandSchema(schema),
    response: { status: res.status, contentType: res.contentType, body: res.json ?? res.text },
    errors, notes, pass: errors.length === 0,
  });
  return res;
}

// ---------- tokens ----------
const login = async (email, password) => (await call({ method: 'POST', url: API + '/auth/login', body: { email, password } })).json.token;
const tokMaria = await login('maria@compras.com', 'maria123');
const tokAdmin = await login('admin@compras.com', 'admin123');
const auth = t => ({ Authorization: `Bearer ${t}` });
const BAD = { Authorization: 'Bearer token-invalido' };
const uniq = Date.now();

// ---------- tests ----------
let n = 0; const T = () => `CT${String(++n).padStart(2, '0')}`;

await test(T(), 'GET /health', '/health', 'get', 200, { method: 'GET', url: ROOT + '/health' }, 'API saudável');
if (HEALTH_DOWN_URL)
  await test(T(), 'GET /health', '/health', 'get', 503, { method: 'GET', url: HEALTH_DOWN_URL + '/health' }, 'API com problemas (instância auxiliar com HEALTH_MEMORY_LIMIT_MB=1)');

await test(T(), 'POST /api/auth/register', '/auth/register', 'post', 201, { method: 'POST', url: API + '/auth/register', body: { name: 'Ana Lima', email: `ana.${uniq}@compras.com`, password: 'ana12345' } }, 'Usuário criado');
await test(T(), 'POST /api/auth/register', '/auth/register', 'post', 400, { method: 'POST', url: API + '/auth/register', body: { name: 'Ana Lima', email: `ana2.${uniq}@compras.com` } }, 'Dados inválidos (sem password)');
await test(T(), 'POST /api/auth/register', '/auth/register', 'post', 409, { method: 'POST', url: API + '/auth/register', body: { name: 'Maria', email: 'maria@compras.com', password: 'maria123' } }, 'E-mail já cadastrado');

await test(T(), 'POST /api/auth/login', '/auth/login', 'post', 200, { method: 'POST', url: API + '/auth/login', body: { email: 'maria@compras.com', password: 'maria123' } }, 'Login realizado');
await test(T(), 'POST /api/auth/login', '/auth/login', 'post', 400, { method: 'POST', url: API + '/auth/login', body: { email: 'maria@compras.com' } }, 'Dados inválidos (sem password)');
await test(T(), 'POST /api/auth/login', '/auth/login', 'post', 401, { method: 'POST', url: API + '/auth/login', body: { email: 'maria@compras.com', password: 'senhaerrada' } }, 'Credenciais incorretas');

await test(T(), 'GET /api/users/me', '/users/me', 'get', 200, { method: 'GET', url: API + '/users/me', headers: auth(tokMaria) }, 'Usuário autenticado');
await test(T(), 'GET /api/users/me', '/users/me', 'get', 401, { method: 'GET', url: API + '/users/me' }, 'Sem token');

await test(T(), 'GET /api/products', '/products', 'get', 200, { method: 'GET', url: API + '/products' }, 'Lista de produtos');

await test(T(), 'POST /api/products', '/products', 'post', 201, { method: 'POST', url: API + '/products', headers: auth(tokAdmin), body: { name: 'Macarrão Espaguete 500g', description: 'Massa de sêmola', price: 4.99, stock: 100 } }, 'Produto criado (admin)');
await test(T(), 'POST /api/products', '/products', 'post', 400, { method: 'POST', url: API + '/products', headers: auth(tokAdmin), body: { description: 'Sem nome e sem preço' } }, 'Dados inválidos (sem name/price)');
await test(T(), 'POST /api/products', '/products', 'post', 401, { method: 'POST', url: API + '/products', headers: BAD, body: { name: 'X', price: 1 } }, 'Token inválido');
await test(T(), 'POST /api/products', '/products', 'post', 403, { method: 'POST', url: API + '/products', headers: auth(tokMaria), body: { name: 'X', price: 1 } }, 'Perfil customer sem permissão');

await test(T(), 'GET /api/products/{id}', '/products/{id}', 'get', 200, { method: 'GET', url: API + '/products/1' }, 'Produto encontrado');
await test(T(), 'GET /api/products/{id}', '/products/{id}', 'get', 400, { method: 'GET', url: API + '/products/abc' }, 'ID inválido');
await test(T(), 'GET /api/products/{id}', '/products/{id}', 'get', 404, { method: 'GET', url: API + '/products/9999' }, 'Produto inexistente');

await test(T(), 'POST /api/purchases', '/purchases', 'post', 201, { method: 'POST', url: API + '/purchases', headers: auth(tokMaria), body: { items: [{ productId: 1, quantity: 2 }, { productId: 4, quantity: 6 }], paymentMethod: 'pix' } }, 'Compra realizada');
await test(T(), 'POST /api/purchases', '/purchases', 'post', 400, { method: 'POST', url: API + '/purchases', headers: auth(tokMaria), body: { items: [], paymentMethod: 'pix' } }, 'Dados inválidos (items vazio)');
await test(T(), 'POST /api/purchases', '/purchases', 'post', 401, { method: 'POST', url: API + '/purchases', body: { items: [{ productId: 1, quantity: 1 }], paymentMethod: 'pix' } }, 'Sem token');
await test(T(), 'POST /api/purchases', '/purchases', 'post', 404, { method: 'POST', url: API + '/purchases', headers: auth(tokMaria), body: { items: [{ productId: 9999, quantity: 1 }], paymentMethod: 'pix' } }, 'Produto inexistente');
await test(T(), 'POST /api/purchases', '/purchases', 'post', 422, { method: 'POST', url: API + '/purchases', headers: auth(tokMaria), body: { items: [{ productId: 8, quantity: 1 }], paymentMethod: 'pix' } }, 'Estoque insuficiente (produto 8)');

await test(T(), 'GET /api/purchases', '/purchases', 'get', 200, { method: 'GET', url: API + '/purchases', headers: auth(tokMaria) }, 'Compras do usuário');
await test(T(), 'GET /api/purchases', '/purchases', 'get', 401, { method: 'GET', url: API + '/purchases', headers: BAD }, 'Token inválido');

await test(T(), 'GET /api/purchases/{id}', '/purchases/{id}', 'get', 200, { method: 'GET', url: API + '/purchases/1', headers: auth(tokMaria) }, 'Compra encontrada');
await test(T(), 'GET /api/purchases/{id}', '/purchases/{id}', 'get', 400, { method: 'GET', url: API + '/purchases/abc', headers: auth(tokMaria) }, 'ID inválido');
await test(T(), 'GET /api/purchases/{id}', '/purchases/{id}', 'get', 401, { method: 'GET', url: API + '/purchases/1' }, 'Sem token');
await test(T(), 'GET /api/purchases/{id}', '/purchases/{id}', 'get', 404, { method: 'GET', url: API + '/purchases/3', headers: auth(tokMaria) }, 'Compra de outro usuário');

fs.writeFileSync(OUT, JSON.stringify(results, null, 2));
for (const r of results) console.log(`${r.id} ${r.pass ? 'PASS' : 'FAIL'} ${r.op} [${r.expectedStatus}] -> ${r.response.status}  errors=${r.errors.length} notes=${r.notes.length}`);
for (const r of results) { if (r.errors.length || r.notes.length) console.log(`\n${r.id}`, r.errors, r.notes); }
