# API de Compras

## Descrição

API REST em JavaScript (Node.js + Express) para controlar compras. Uma compra é uma lista de produtos, com suas quantidades, que o usuário paga para levar para casa.

A API oferece:

- **Cadastro e login de usuários**, com autenticação por **token JWT**
- **Catálogo de produtos** (listagem, detalhe e cadastro, este último só para administradores)
- **Realização de compras**, com validação de estoque, baixa de estoque e cálculo do total
- **Consulta das compras** do usuário autenticado
- **Banco de dados em memória**: não é preciso instalar nada. Os dados voltam ao estado inicial sempre que a aplicação reinicia.
- **Documentação Swagger** acessível pelo navegador
- **Logs por camada**, no console e em arquivo, com um `requestId` para rastrear cada requisição

### Arquitetura em camadas

```
src/
├── server.js            # Server: carrega os dados de teste e sobe o HTTP
├── app.js               # Configura o Express, o Swagger, os middlewares e monta os controllers
├── config/              # Configurações (porta, JWT, logs)
├── controllers/         # Controllers: registram as próprias rotas/verbos e devolvem a resposta HTTP
├── middlewares/         # Middlewares: autenticação JWT, log de requisição, tratamento de erros
├── services/            # Services: regras de negócio e validações
├── models/              # Models: User, Product, Purchase (e PurchaseItem)
├── repositories/        # Repositories: acesso ao banco em memória
├── database/            # Banco em memória (memoryDb.js) e dados de teste (seed.js)
└── utils/               # Logger, AppError, contexto da requisição
docs/
└── swagger.json         # Especificação OpenAPI 3
logs/
└── app.log              # Gerado em tempo de execução
```

Fluxo de uma requisição: `Server → Middlewares → Controller → Service → Repository → banco em memória`.

As rotas e os verbos HTTP ficam registrados diretamente em cada controller, que exporta um `express.Router`. Exemplo (`src/controllers/productController.js`):

```js
router.get('/products', (req, res) => { ... });
router.post('/products', authenticate, authorize('admin'), (req, res) => { ... });
```

O `app.js` apenas monta os controllers: `app.use('/api', authController, userController, productController, purchaseController)`.

## Como instalar

Pré-requisito: **Node.js 18 ou superior**.

```bash
npm install
npm start          # ou: npm run dev  (reinicia ao salvar arquivos)
```

A API sobe em `http://localhost:3000`.

### Variáveis de ambiente (opcionais)

| Variável         | Padrão               | Descrição                                   |
|------------------|----------------------|---------------------------------------------|
| `PORT`           | `3000`               | Porta HTTP                                  |
| `JWT_SECRET`     | `compras-secret-dev` | Chave de assinatura do JWT (troque em produção) |
| `JWT_EXPIRES_IN` | `1h`                 | Validade do token                           |
| `LOG_LEVEL`      | `debug`              | `error`, `warn`, `info` ou `debug`          |
| `LOG_DIR`        | `./logs`             | Pasta do arquivo de log                     |
| `HEALTH_MEMORY_LIMIT_MB` | `512`      | Uso de memória (RSS) acima do qual o `/health` reporta `DOWN` |

## Endpoints

Prefixo base: `/api`. Para as rotas marcadas com 🔒, envie o header `Authorization: Bearer <token>`.

| Método | Rota                  | Auth           | Descrição                                   |
|--------|-----------------------|----------------|---------------------------------------------|
| POST   | `/api/auth/register`  | –              | Cadastra um usuário (perfil `customer`)     |
| POST   | `/api/auth/login`     | –              | Faz login e retorna o token JWT             |
| GET    | `/api/users/me`       | 🔒             | Dados do usuário logado                     |
| GET    | `/api/products`       | –              | Lista produtos (filtro opcional `?name=`)   |
| GET    | `/api/products/:id`   | –              | Detalha um produto                          |
| POST   | `/api/products`       | 🔒 admin       | Cadastra um produto                         |
| POST   | `/api/purchases`      | 🔒             | Realiza uma compra                          |
| GET    | `/api/purchases`      | 🔒             | Lista as compras do usuário logado          |
| GET    | `/api/purchases/:id`  | 🔒             | Detalha uma compra do usuário logado        |
| GET    | `/health`             | –              | Verifica se a API está de pé e saudável     |
| GET    | `/api-docs`           | –              | Swagger UI                                  |
| GET    | `/api-docs.json`      | –              | Especificação OpenAPI em JSON               |

### Health check

`GET /health` retorna **200** quando todas as verificações estão `up` e **503** quando alguma falha. Isso permite usar o endpoint em load balancers, Docker ou Kubernetes.

```json
{
  "status": "UP",
  "timestamp": "2026-12-01T20:00:00.000Z",
  "uptimeSeconds": 120,
  "version": "1.0.0",
  "checks": {
    "database": { "status": "up", "users": 3, "products": 8, "purchases": 3 },
    "memory":   { "status": "up", "rssMb": 52.3, "heapUsedMb": 9.1, "heapTotalMb": 12.4, "limitMb": 512 }
  }
}
```

- **database**: confirma que as coleções do banco em memória estão acessíveis e informa quantos registros cada uma tem.
- **memory**: compara o uso de memória do processo com `HEALTH_MEMORY_LIMIT_MB`.

### Exemplo: login e compra

```bash
# 1. Login
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"maria@compras.com","password":"maria123"}'

# 2. Compra (use o token retornado no passo 1)
curl -X POST http://localhost:3000/api/purchases \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{"items":[{"productId":1,"quantity":2},{"productId":4,"quantity":6}],"paymentMethod":"pix"}'
```

### Regras da compra

- `items` precisa ter ao menos um item. `productId` e `quantity` devem ser inteiros positivos.
- `paymentMethod` aceita `pix`, `cartao_credito`, `cartao_debito` ou `boleto`.
- Itens repetidos com o mesmo `productId` têm as quantidades somadas.
- Todos os itens são validados antes de qualquer alteração. Se um produto não existe (404) ou não tem estoque suficiente (422), nada é gravado.
- Em caso de sucesso, o estoque é baixado e a compra é registrada com o preço unitário do momento, o subtotal por item e o total.
- Um usuário só vê as próprias compras. A compra de outro usuário retorna 404.

### Formato de erro

```json
{ "error": "Dados inválidos", "details": ["..."], "requestId": "5f0a515c-..." }
```

| Status | Quando                                              |
|--------|-----------------------------------------------------|
| 400    | Dados inválidos ou JSON malformado                  |
| 401    | Token ausente, inválido ou expirado; login incorreto |
| 403    | Perfil sem permissão (ex.: cliente criando produto) |
| 404    | Rota, produto ou compra não encontrados             |
| 409    | E-mail já cadastrado                                |
| 422    | Estoque insuficiente                                |
| 500    | Erro inesperado (detalhes apenas no log)            |

## Dados de teste

Carregados automaticamente a cada inicialização (`src/database/seed.js`).

### Usuários

| ID | Nome          | E-mail              | Senha      | Perfil     |
|----|---------------|---------------------|------------|------------|
| 1  | Administrador | admin@compras.com   | admin123   | `admin`    |
| 2  | Maria Silva   | maria@compras.com   | maria123   | `customer` |
| 3  | João Souza    | joao@compras.com    | joao123    | `customer` |

### Produtos

| ID | Produto                    | Preço (R$) | Estoque |
|----|----------------------------|-----------:|--------:|
| 1  | Arroz Branco 5kg           | 27,90      | 50      |
| 2  | Feijão Carioca 1kg         | 8,49       | 80      |
| 3  | Café Torrado 500g          | 18,75      | 30      |
| 4  | Leite Integral 1L          | 5,39       | 120     |
| 5  | Azeite Extra Virgem 500ml  | 39,90      | 15      |
| 6  | Sabão em Pó 1,6kg          | 22,50      | 25      |
| 7  | Papel Higiênico 12un       | 24,99      | 40      |
| 8  | Chocolate ao Leite 90g     | 6,99       | **0** (para testar estoque insuficiente) |

### Compras

| ID | Usuário | Itens                                   | Pagamento        | Total (R$) |
|----|---------|-----------------------------------------|------------------|-----------:|
| 1  | Maria   | 1× Arroz, 2× Feijão, 6× Leite           | `pix`            | 77,22      |
| 2  | Maria   | 2× Café, 1× Azeite                      | `cartao_credito` | 77,40      |
| 3  | João    | 1× Sabão em Pó, 2× Papel Higiênico      | `boleto`         | 72,48      |

> As compras de teste representam um histórico e não alteram o estoque inicial mostrado acima.

## Logs

Cada camada tem seu próprio logger (`Server`, `Database`, `Middleware:Request`, `Middleware:Auth`, `Middleware:Error`, `Controller:*`, `Service:*`, `Repository:*`).

- **Console**: formato legível e colorido.
- **Arquivo** `logs/app.log`: uma linha JSON por evento, com `timestamp`, `level`, `layer`, `requestId`, `userId`, `message` e `meta`.

Toda resposta traz o header `X-Request-Id`, e as respostas de erro trazem também `requestId` no corpo. Para ver tudo o que aconteceu numa requisição, em todas as camadas:

```bash
grep "5f0a515c-b2f2-494f-879e-1b99482ca8cf" logs/app.log
```

Para ver apenas os erros:

```bash
grep '"level":"error"' logs/app.log
```

Você também pode enviar seu próprio `X-Request-Id` na requisição; ele será reaproveitado nos logs.

## URLs importantes

| Recurso           | URL                                    |
|-------------------|----------------------------------------|
| API (base)        | http://localhost:3000/api              |
| Swagger UI        | http://localhost:3000/api-docs         |
| OpenAPI (JSON)    | http://localhost:3000/api-docs.json    |
| Health check      | http://localhost:3000/health           |

## Notas finais

- **Dados voláteis**: o banco é em memória, então cadastros, compras e alterações de estoque são perdidos ao reiniciar.
- **Segurança**: as senhas são armazenadas com hash bcrypt. O `JWT_SECRET` padrão serve apenas para desenvolvimento.
- **Testes automatizados**: não foram incluídos de propósito. `src/app.js` exporta o app Express sem chamar `listen`, o que facilita usar ferramentas como Supertest. `src/database/memoryDb.js` expõe `reset()` para limpar o estado entre testes.
- **Swagger**: no Swagger UI, faça login, clique em **Authorize** e cole apenas o token, sem o prefixo `Bearer`.
