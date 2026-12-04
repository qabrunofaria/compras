import { expect, schemaDaResposta } from '../helpers/schema.mjs';
import { enviar, registrar } from '../helpers/request.mjs';
import { carregarDados } from '../helpers/data.mjs';
import { env } from '../helpers/env.mjs';

const { login: dados } = carregarDados('auth');

describe('Autenticação - POST /api/auth/login', () => {
  it('200 - login realizado: corpo em conformidade com o schema LoginResponse', async function () {
    const schema = schemaDaResposta('/auth/login', 'post', 200);
    const { res, requisicao } = await enviar({ method: 'POST', path: '/api/auth/login', body: env.customer });
    registrar(this, { requisicao: { ...requisicao, body: { ...requisicao.body, password: '***' } }, schema, res });

    expect(res.status).to.equal(200);
    expect(res.headers['content-type']).to.match(/application\/json/);
    expect(res.body).to.matchSchema(schema);
  });

  it('400 - dados inválidos (sem password): corpo em conformidade com o schema Error', async function () {
    const schema = schemaDaResposta('/auth/login', 'post', 400);
    const { res, requisicao } = await enviar({ method: 'POST', path: '/api/auth/login', body: { email: env.customer.email } });
    registrar(this, { requisicao, schema, res });

    expect(res.status).to.equal(400);
    expect(res.headers['content-type']).to.match(/application\/json/);
    expect(res.body).to.matchSchema(schema);
  });

  it('401 - credenciais incorretas: corpo em conformidade com o schema Error', async function () {
    const schema = schemaDaResposta('/auth/login', 'post', 401);
    const body = { email: env.customer.email, password: dados.senhaIncorreta };
    const { res, requisicao } = await enviar({ method: 'POST', path: '/api/auth/login', body });
    registrar(this, { requisicao, schema, res });

    expect(res.status).to.equal(401);
    expect(res.headers['content-type']).to.match(/application\/json/);
    expect(res.body).to.matchSchema(schema);
  });
});
