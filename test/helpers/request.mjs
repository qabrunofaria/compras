// Envio de requisições e registro de requisição/schema/resposta no relatório Mochawesome.
import request from 'supertest';
import addContext from 'mochawesome/addContext.js';
import { env } from './env.mjs';

const mascarar = (headers) => Object.fromEntries(Object.entries(headers).map(([k, v]) => (
  /^authorization$/i.test(k) ? [k, String(v).replace(/^(\S+\s+)?(.{12}).+$/, (m, tipo = '', ini) => `${tipo}${ini}…`)] : [k, v]
)));

/**
 * Envia uma requisição à API.
 * @returns {{ res: import('supertest').Response, requisicao: object }}
 */
export async function enviar({ method, path, headers = {}, body, baseUrl = env.baseUrl }) {
  let req = request(baseUrl)[method.toLowerCase()](path).set(headers);
  if (body !== undefined) req = req.send(body);
  const res = await req;
  const enviados = body !== undefined ? { ...headers, 'Content-Type': 'application/json' } : headers;
  return { res, requisicao: { method: method.toUpperCase(), url: baseUrl + path, headers: mascarar(enviados), body } };
}

/**
 * Anexa ao teste atual (no relatório Mochawesome) a requisição enviada, o JSON Schema esperado e o corpo recebido.
 * Use dentro de `it(..., async function () { ... })` passando `this`.
 */
export function registrar(contextoDoTeste, { requisicao, schema, res }) {
  addContext(contextoDoTeste, { title: '1) Requisição enviada', value: requisicao });
  addContext(contextoDoTeste, { title: '2) JSON Schema esperado', value: schema });
  addContext(contextoDoTeste, { title: `3) Corpo da resposta (status ${res.status})`, value: res.body });
}
