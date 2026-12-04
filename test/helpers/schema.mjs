// Lê os JSON Schemas de resposta do Swagger e adiciona ao Chai a asserção `matchSchema`.
import { readFileSync } from 'node:fs';
import { use, expect } from 'chai';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import { env } from './env.mjs';

const spec = JSON.parse(readFileSync(env.swaggerPath, 'utf8'));

const getRef = (ref) => ref.replace(/^#\//, '').split('/').reduce((obj, key) => obj[key], spec);

function deref(node) {
  if (Array.isArray(node)) return node.map(deref);
  if (node && typeof node === 'object') {
    if (node.$ref) return deref(getRef(node.$ref));
    return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, deref(v)]));
  }
  return node;
}

/**
 * Devolve o JSON Schema da resposta de uma operação para um status code, com os $ref resolvidos.
 * @param {string} specPath chave em `paths` do Swagger (ex.: '/products/{id}')
 * @param {string} method verbo HTTP (ex.: 'get')
 * @param {number} status status code documentado (ex.: 200)
 */
export function schemaDaResposta(specPath, method, status) {
  const operacao = spec.paths[specPath]?.[method.toLowerCase()];
  if (!operacao) throw new Error(`Operação ${method.toUpperCase()} ${specPath} não existe no Swagger`);
  let resposta = operacao.responses[String(status)];
  if (!resposta) throw new Error(`Status ${status} não documentado para ${method.toUpperCase()} ${specPath}`);
  if (resposta.$ref) resposta = getRef(resposta.$ref);
  return deref(resposta.content['application/json'].schema);
}

// Validador JSON Schema (OpenAPI 3: ignora palavras como "example" e aceita o format "float").
const ajv = new Ajv({ allErrors: true, strict: false });
addFormats(ajv);
if (!ajv.formats.float) ajv.addFormat('float', true);
const cache = new WeakMap();

// Asserção do Chai: expect(corpo).to.matchSchema(schema)
use((chai) => {
  chai.Assertion.addMethod('matchSchema', function (schema) {
    let validar = cache.get(schema);
    if (!validar) { validar = ajv.compile(schema); cache.set(schema, validar); }
    const valido = validar(this._obj);
    const erros = (validar.errors || []).map((e) => `${e.instancePath || '$'} ${e.message}${e.params?.allowedValues ? ` ${JSON.stringify(e.params.allowedValues)}` : ''}`);
    this.assert(
      valido,
      `esperado que o corpo estivesse em conformidade com o JSON Schema, mas há erros:\n  - ${erros.join('\n  - ')}`,
      'esperado que o corpo NÃO estivesse em conformidade com o JSON Schema',
    );
  });
});

export { expect };
