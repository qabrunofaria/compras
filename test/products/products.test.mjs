import { expect, schemaDaResposta } from '../helpers/schema.mjs';
import { enviar, registrar } from '../helpers/request.mjs';
import { loginAdmin, loginCliente, bearer } from '../helpers/auth.mjs';
import { carregarDados, sufixoUnico } from '../helpers/data.mjs';

const dados = carregarDados('products');

describe('Produtos', () => {
  let tokenAdmin;
  let tokenCliente;
  before(async () => {
    tokenAdmin = await loginAdmin();
    tokenCliente = await loginCliente();
  });

  describe('GET /api/products', () => {
    it('200 - lista de produtos: corpo em conformidade com array de Product', async function () {
      const schema = schemaDaResposta('/products', 'get', 200);
      const { res, requisicao } = await enviar({ method: 'GET', path: '/api/products' });
      registrar(this, { requisicao, schema, res });

      expect(res.status).to.equal(200);
      expect(res.headers['content-type']).to.match(/application\/json/);
      expect(res.body).to.matchSchema(schema);
    });
  });

  describe('POST /api/products', () => {
    it('201 - produto criado (admin): corpo em conformidade com o schema Product', async function () {
      const schema = schemaDaResposta('/products', 'post', 201);
      const body = { ...dados.novoProduto, name: `${dados.novoProduto.name} ${sufixoUnico()}` };
      const { res, requisicao } = await enviar({ method: 'POST', path: '/api/products', headers: bearer(tokenAdmin), body });
      registrar(this, { requisicao, schema, res });

      expect(res.status).to.equal(201);
      expect(res.headers['content-type']).to.match(/application\/json/);
      expect(res.body).to.matchSchema(schema);
    });

    it('400 - dados inválidos (sem name e price): corpo em conformidade com o schema Error', async function () {
      const schema = schemaDaResposta('/products', 'post', 400);
      const { res, requisicao } = await enviar({ method: 'POST', path: '/api/products', headers: bearer(tokenAdmin), body: dados.produtoSemNomeEPreco });
      registrar(this, { requisicao, schema, res });

      expect(res.status).to.equal(400);
      expect(res.headers['content-type']).to.match(/application\/json/);
      expect(res.body).to.matchSchema(schema);
    });

    it('401 - sem token: corpo em conformidade com o schema Error', async function () {
      const schema = schemaDaResposta('/products', 'post', 401);
      const { res, requisicao } = await enviar({ method: 'POST', path: '/api/products', body: dados.produtoSimples });
      registrar(this, { requisicao, schema, res });

      expect(res.status).to.equal(401);
      expect(res.headers['content-type']).to.match(/application\/json/);
      expect(res.body).to.matchSchema(schema);
    });

    it('403 - perfil customer sem permissão: corpo em conformidade com o schema Error', async function () {
      const schema = schemaDaResposta('/products', 'post', 403);
      const { res, requisicao } = await enviar({ method: 'POST', path: '/api/products', headers: bearer(tokenCliente), body: dados.produtoSimples });
      registrar(this, { requisicao, schema, res });

      expect(res.status).to.equal(403);
      expect(res.headers['content-type']).to.match(/application\/json/);
      expect(res.body).to.matchSchema(schema);
    });
  });

  describe('GET /api/products/{id}', () => {
    it('200 - produto encontrado: corpo em conformidade com o schema Product', async function () {
      const schema = schemaDaResposta('/products/{id}', 'get', 200);
      const { res, requisicao } = await enviar({ method: 'GET', path: `/api/products/${dados.idExistente}` });
      registrar(this, { requisicao, schema, res });

      expect(res.status).to.equal(200);
      expect(res.headers['content-type']).to.match(/application\/json/);
      expect(res.body).to.matchSchema(schema);
    });

    it('400 - ID inválido: corpo em conformidade com o schema Error', async function () {
      const schema = schemaDaResposta('/products/{id}', 'get', 400);
      const { res, requisicao } = await enviar({ method: 'GET', path: `/api/products/${dados.idInvalido}` });
      registrar(this, { requisicao, schema, res });

      expect(res.status).to.equal(400);
      expect(res.headers['content-type']).to.match(/application\/json/);
      expect(res.body).to.matchSchema(schema);
    });

    it('404 - produto inexistente: corpo em conformidade com o schema Error', async function () {
      const schema = schemaDaResposta('/products/{id}', 'get', 404);
      const { res, requisicao } = await enviar({ method: 'GET', path: `/api/products/${dados.idInexistente}` });
      registrar(this, { requisicao, schema, res });

      expect(res.status).to.equal(404);
      expect(res.headers['content-type']).to.match(/application\/json/);
      expect(res.body).to.matchSchema(schema);
    });
  });
});
