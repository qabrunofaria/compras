// Login e cabeçalho de autenticação.
import request from 'supertest';
import { env } from './env.mjs';

const tokens = new Map();

/** Faz login e devolve o token JWT (guardado em cache por e-mail durante a execução). */
export async function login({ email, password }) {
  if (tokens.has(email)) return tokens.get(email);
  const res = await request(env.baseUrl).post('/api/auth/login').send({ email, password });
  if (res.status !== 200 || !res.body.token) throw new Error(`Falha no login de ${email}: status ${res.status}`);
  tokens.set(email, res.body.token);
  return res.body.token;
}

export const loginAdmin = () => login(env.admin);
export const loginCliente = () => login(env.customer);

/** Cabeçalho Authorization: Bearer <token>. */
export const bearer = (token) => ({ Authorization: `Bearer ${token}` });
