import { expect, schemaDaResposta } from '../helpers/schema.mjs';
import { enviar, registrar } from '../helpers/request.mjs';
import { carregarDados, emailUnico } from '../helpers/data.mjs';
import { env } from '../helpers/env.mjs';

const { register: dados } = carregarDados('auth');

describe('Autenticação - POST /api/auth/register', () => {
  it('201 - usuário criado: corpo em conformidade com o schema User', async function () {
    const schema = schemaDaResposta('/auth/register', 'post', 201);
    const body = { ...dados.usuarioValido, email: emailUnico(dados.usuarioValido.email) };
    const { res, requisicao } = await enviar({ method: 'POST', path: '/api/auth/register', body });
    registrar(this, { requisicao, schema, res });

    expect(res.status).to.equal(201);
    expect(res.headers['content-type']).to.match(/application\/json/);
    expect(res.body).to.matchSchema(schema);
  });

  it('400 - dados inválidos (sem password): corpo em conformidade com o schema Error', async function () {
    const schema = schemaDaResposta('/auth/register', 'post', 400);
    const body = { ...dados.usuarioSemSenha, email: emailUnico(dados.usuarioSemSenha.email) };
    const { res, requisicao } = await enviar({ method: 'POST', path: '/api/auth/register', body });
    registrar(this, { requisicao, schema, res });

    expect(res.status).to.equal(400);
    expect(res.headers['content-type']).to.match(/application\/json/);
    expect(res.body).to.matchSchema(schema);
  });

  it('409 - e-mail já cadastrado: corpo em conformidade com o schema Error', async function () {
    const schema = schemaDaResposta('/auth/register', 'post', 409);
    const body = { name: dados.nomeUsuarioDuplicado, email: env.customer.email, password: env.customer.password };
    const { res, requisicao } = await enviar({ method: 'POST', path: '/api/auth/register', body });
    registrar(this, { requisicao, schema, res });

    expect(res.status).to.equal(409);
    expect(res.headers['content-type']).to.match(/application\/json/);
    expect(res.body).to.matchSchema(schema);
  });
});
