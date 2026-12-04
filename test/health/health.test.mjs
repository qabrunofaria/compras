import { expect, schemaDaResposta } from '../helpers/schema.mjs';
import { enviar, registrar } from '../helpers/request.mjs';
import { iniciarInstanciaDegradada } from '../helpers/auxServer.mjs';

describe('Health - GET /health', () => {
  it('200 - API saudável: corpo em conformidade com o schema Health', async function () {
    const schema = schemaDaResposta('/health', 'get', 200);
    const { res, requisicao } = await enviar({ method: 'GET', path: '/health' });
    registrar(this, { requisicao, schema, res });

    expect(res.status).to.equal(200);
    expect(res.headers['content-type']).to.match(/application\/json/);
    expect(res.body).to.matchSchema(schema);
  });

  describe('com a API degradada (instância auxiliar)', () => {
    let instancia;
    before(async () => { instancia = await iniciarInstanciaDegradada(); });
    after(() => instancia?.parar());

    it('503 - API com problemas: corpo em conformidade com o schema Health', async function () {
      const schema = schemaDaResposta('/health', 'get', 503);
      const { res, requisicao } = await enviar({ method: 'GET', path: '/health', baseUrl: instancia.baseUrl });
      registrar(this, { requisicao, schema, res });

      expect(res.status).to.equal(503);
      expect(res.headers['content-type']).to.match(/application\/json/);
      expect(res.body).to.matchSchema(schema);
    });
  });
});
