import { expect, schemaDaResposta } from '../helpers/schema.mjs';
import { enviar, registrar } from '../helpers/request.mjs';
import { loginCliente, bearer } from '../helpers/auth.mjs';
import { carregarDados } from '../helpers/data.mjs';

const dados = carregarDados('purchases');

describe('Compras', () => {
  let token;
  before(async () => { token = await loginCliente(); });

  describe('POST /api/purchases', () => {
    it('201 - compra realizada: corpo em conformidade com o schema Purchase', async function () {
      const schema = schemaDaResposta('/purchases', 'post', 201);
      const { res, requisicao } = await enviar({ method: 'POST', path: '/api/purchases', headers: bearer(token), body: dados.compraValida });
      registrar(this, { requisicao, schema, res });

      expect(res.status).to.equal(201);
      expect(res.headers['content-type']).to.match(/application\/json/);
      expect(res.body).to.matchSchema(schema);
    });

    it('400 - dados inválidos (items vazio): corpo em conformidade com o schema Error', async function () {
      const schema = schemaDaResposta('/purchases', 'post', 400);
      const { res, requisicao } = await enviar({ method: 'POST', path: '/api/purchases', headers: bearer(token), body: dados.compraSemItens });
      registrar(this, { requisicao, schema, res });

      expect(res.status).to.equal(400);
      expect(res.headers['content-type']).to.match(/application\/json/);
      expect(res.body).to.matchSchema(schema);
    });

    it('401 - sem token: corpo em conformidade com o schema Error', async function () {
      const schema = schemaDaResposta('/purchases', 'post', 401);
      const { res, requisicao } = await enviar({ method: 'POST', path: '/api/purchases', body: dados.compraValida });
      registrar(this, { requisicao, schema, res });

      expect(res.status).to.equal(401);
      expect(res.headers['content-type']).to.match(/application\/json/);
      expect(res.body).to.matchSchema(schema);
    });

    it('404 - produto inexistente: corpo em conformidade com o schema Error', async function () {
      const schema = schemaDaResposta('/purchases', 'post', 404);
      const { res, requisicao } = await enviar({ method: 'POST', path: '/api/purchases', headers: bearer(token), body: dados.compraProdutoInexistente });
      registrar(this, { requisicao, schema, res });

      expect(res.status).to.equal(404);
      expect(res.headers['content-type']).to.match(/application\/json/);
      expect(res.body).to.matchSchema(schema);
    });

    it('422 - estoque insuficiente: corpo em conformidade com o schema Error', async function () {
      const schema = schemaDaResposta('/purchases', 'post', 422);
      const { res, requisicao } = await enviar({ method: 'POST', path: '/api/purchases', headers: bearer(token), body: dados.compraSemEstoque });
      registrar(this, { requisicao, schema, res });

      expect(res.status).to.equal(422);
      expect(res.headers['content-type']).to.match(/application\/json/);
      expect(res.body).to.matchSchema(schema);
    });
  });

  describe('GET /api/purchases', () => {
    it('200 - compras do usuário: corpo em conformidade com array de Purchase', async function () {
      const schema = schemaDaResposta('/purchases', 'get', 200);
      const { res, requisicao } = await enviar({ method: 'GET', path: '/api/purchases', headers: bearer(token) });
      registrar(this, { requisicao, schema, res });

      expect(res.status).to.equal(200);
      expect(res.headers['content-type']).to.match(/application\/json/);
      expect(res.body).to.matchSchema(schema);
    });

    it('401 - sem token: corpo em conformidade com o schema Error', async function () {
      const schema = schemaDaResposta('/purchases', 'get', 401);
      const { res, requisicao } = await enviar({ method: 'GET', path: '/api/purchases' });
      registrar(this, { requisicao, schema, res });

      expect(res.status).to.equal(401);
      expect(res.headers['content-type']).to.match(/application\/json/);
      expect(res.body).to.matchSchema(schema);
    });
  });

  describe('GET /api/purchases/{id}', () => {
    let idCompra;
    // Cria a compra consultada, para não depender da ordem dos testes nem das compras do banco.
    before(async () => {
      const { res } = await enviar({ method: 'POST', path: '/api/purchases', headers: bearer(token), body: dados.compraValida });
      if (res.status !== 201) throw new Error(`Não foi possível criar a compra de apoio: status ${res.status}`);
      idCompra = res.body.id;
    });

    it('200 - compra encontrada: corpo em conformidade com o schema Purchase', async function () {
      const schema = schemaDaResposta('/purchases/{id}', 'get', 200);
      const { res, requisicao } = await enviar({ method: 'GET', path: `/api/purchases/${idCompra}`, headers: bearer(token) });
      registrar(this, { requisicao, schema, res });

      expect(res.status).to.equal(200);
      expect(res.headers['content-type']).to.match(/application\/json/);
      expect(res.body).to.matchSchema(schema);
    });

    it('400 - ID inválido: corpo em conformidade com o schema Error', async function () {
      const schema = schemaDaResposta('/purchases/{id}', 'get', 400);
      const { res, requisicao } = await enviar({ method: 'GET', path: `/api/purchases/${dados.idInvalido}`, headers: bearer(token) });
      registrar(this, { requisicao, schema, res });

      expect(res.status).to.equal(400);
      expect(res.headers['content-type']).to.match(/application\/json/);
      expect(res.body).to.matchSchema(schema);
    });

    it('401 - sem token: corpo em conformidade com o schema Error', async function () {
      const schema = schemaDaResposta('/purchases/{id}', 'get', 401);
      const { res, requisicao } = await enviar({ method: 'GET', path: `/api/purchases/${idCompra}` });
      registrar(this, { requisicao, schema, res });

      expect(res.status).to.equal(401);
      expect(res.headers['content-type']).to.match(/application\/json/);
      expect(res.body).to.matchSchema(schema);
    });

    it('404 - compra inexistente: corpo em conformidade com o schema Error', async function () {
      const schema = schemaDaResposta('/purchases/{id}', 'get', 404);
      const { res, requisicao } = await enviar({ method: 'GET', path: `/api/purchases/${dados.idInexistente}`, headers: bearer(token) });
      registrar(this, { requisicao, schema, res });

      expect(res.status).to.equal(404);
      expect(res.headers['content-type']).to.match(/application\/json/);
      expect(res.body).to.matchSchema(schema);
    });
  });
});
