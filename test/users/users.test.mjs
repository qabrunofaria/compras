import { expect, schemaDaResposta } from '../helpers/schema.mjs';
import { enviar, registrar } from '../helpers/request.mjs';
import { loginCliente, bearer } from '../helpers/auth.mjs';

describe('Usuários - GET /api/users/me', () => {
  let token;
  before(async () => { token = await loginCliente(); });

  it('200 - usuário autenticado: corpo em conformidade com o schema User', async function () {
    const schema = schemaDaResposta('/users/me', 'get', 200);
    const { res, requisicao } = await enviar({ method: 'GET', path: '/api/users/me', headers: bearer(token) });
    registrar(this, { requisicao, schema, res });

    expect(res.status).to.equal(200);
    expect(res.headers['content-type']).to.match(/application\/json/);
    expect(res.body).to.matchSchema(schema);
  });

  it('401 - sem token: corpo em conformidade com o schema Error', async function () {
    const schema = schemaDaResposta('/users/me', 'get', 401);
    const { res, requisicao } = await enviar({ method: 'GET', path: '/api/users/me' });
    registrar(this, { requisicao, schema, res });

    expect(res.status).to.equal(401);
    expect(res.headers['content-type']).to.match(/application\/json/);
    expect(res.body).to.matchSchema(schema);
  });
});
