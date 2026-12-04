# Relatório de testes de conformidade com o JSON Schema: API de Compras

- **Data de execução:** 2026-12-02
- **Especificação:** `docs/swagger.json` (OpenAPI 3.0.3). O caminho informado, `src/docs/swagger.json`, não existe.
- **Alvo:** http://localhost:3000
- **Escopo:** apenas a verificação do corpo de cada resposta contra o JSON Schema declarado para a combinação operação + status code. Nenhuma outra técnica de teste foi aplicada.
- **Critério de validação:** `$ref`, `type` (integer × number), `enum`, `format` (date-time, email, uuid), `oneOf`, `properties`, `items`, `required` e `minimum`, além da checagem de que o status recebido é o esperado e de que o corpo é `application/json`. Campos retornados mas não declarados, e campos declarados mas ausentes, aparecem como *observações*: o schema não usa `additionalProperties: false` nem `required`, então eles não violam o contrato.

## Resumo

| Resultado | Quantidade |
|---|---|
| Verificações executadas | 29 |
| Em conformidade | 29 |
| Fora de conformidade | 0 |

| ID | Operação | Status esperado | Status recebido | Cenário | Resultado |
|---|---|---|---|---|---|
| CT01 | `GET /health` | 200 | 200 | API saudável | ✅ Conforme |
| CT02 | `GET /health` | 503 | 503 | API com problemas (instância auxiliar com HEALTH_MEMORY_LIMIT_MB=1) | ✅ Conforme |
| CT03 | `POST /api/auth/register` | 201 | 201 | Usuário criado | ✅ Conforme |
| CT04 | `POST /api/auth/register` | 400 | 400 | Dados inválidos (sem password) | ✅ Conforme |
| CT05 | `POST /api/auth/register` | 409 | 409 | E-mail já cadastrado | ✅ Conforme |
| CT06 | `POST /api/auth/login` | 200 | 200 | Login realizado | ✅ Conforme |
| CT07 | `POST /api/auth/login` | 400 | 400 | Dados inválidos (sem password) | ✅ Conforme |
| CT08 | `POST /api/auth/login` | 401 | 401 | Credenciais incorretas | ✅ Conforme |
| CT09 | `GET /api/users/me` | 200 | 200 | Usuário autenticado | ✅ Conforme |
| CT10 | `GET /api/users/me` | 401 | 401 | Sem token | ✅ Conforme |
| CT11 | `GET /api/products` | 200 | 200 | Lista de produtos | ✅ Conforme |
| CT12 | `POST /api/products` | 201 | 201 | Produto criado (admin) | ✅ Conforme |
| CT13 | `POST /api/products` | 400 | 400 | Dados inválidos (sem name/price) | ✅ Conforme |
| CT14 | `POST /api/products` | 401 | 401 | Token inválido | ✅ Conforme |
| CT15 | `POST /api/products` | 403 | 403 | Perfil customer sem permissão | ✅ Conforme |
| CT16 | `GET /api/products/{id}` | 200 | 200 | Produto encontrado | ✅ Conforme |
| CT17 | `GET /api/products/{id}` | 400 | 400 | ID inválido | ✅ Conforme |
| CT18 | `GET /api/products/{id}` | 404 | 404 | Produto inexistente | ✅ Conforme |
| CT19 | `POST /api/purchases` | 201 | 201 | Compra realizada | ✅ Conforme |
| CT20 | `POST /api/purchases` | 400 | 400 | Dados inválidos (items vazio) | ✅ Conforme |
| CT21 | `POST /api/purchases` | 401 | 401 | Sem token | ✅ Conforme |
| CT22 | `POST /api/purchases` | 404 | 404 | Produto inexistente | ✅ Conforme |
| CT23 | `POST /api/purchases` | 422 | 422 | Estoque insuficiente (produto 8) | ✅ Conforme |
| CT24 | `GET /api/purchases` | 200 | 200 | Compras do usuário | ✅ Conforme |
| CT25 | `GET /api/purchases` | 401 | 401 | Token inválido | ✅ Conforme |
| CT26 | `GET /api/purchases/{id}` | 200 | 200 | Compra encontrada | ✅ Conforme |
| CT27 | `GET /api/purchases/{id}` | 400 | 400 | ID inválido | ✅ Conforme |
| CT28 | `GET /api/purchases/{id}` | 401 | 401 | Sem token | ✅ Conforme |
| CT29 | `GET /api/purchases/{id}` | 404 | 404 | Compra de outro usuário | ✅ Conforme |

## Possíveis erros identificados

1. **Nenhuma resposta violou o JSON Schema declarado.** Todas as 29 respostas respeitam tipos, enums e formatos do Swagger.
2. **Os schemas de resposta não declaram `required`.** Isso vale para `User`, `LoginResponse`, `Product`, `Purchase`, `PurchaseItem`, `Error` e `Health`. Um corpo vazio `{}` também seria considerado válido, então o contrato não detecta a falta de campos essenciais, como `id`, `token` ou `error`. Recomendação: incluir `required` nos schemas de resposta.
3. **O campo `details` do schema `Error` aparece de forma inconsistente.** Ele está ausente em 14 das 18 respostas de erro (CT05, CT07, CT08, CT10, CT14, CT15, CT17, CT18, CT21, CT22, CT25, CT27, CT28, CT29). Quando aparece, é um array de strings nos 400 de validação e um objeto no 422 (CT23). Ambas as formas são aceitas pelo `oneOf`, mas a documentação não diz quando cada forma é usada.
4. **As respostas 400 têm dois formatos diferentes.** `POST /auth/register`, `POST /products` e `POST /purchases` retornam `"error": "Dados inválidos"` com `details`. Já `POST /auth/login` (CT07) e `GET /products/{id}` e `GET /purchases/{id}` com id inválido (CT17, CT27) retornam só `error`, com uma mensagem específica. As duas variantes estão de acordo com o schema, mas divergem do "Formato de erro" do README.
5. **Os campos `paymentMethod` e `status` de `Purchase` não têm `enum` no schema de resposta.** No `PurchaseRequest`, `paymentMethod` tem enum, mas na resposta qualquer string seria aceita. Recomendação: replicar o enum e definir os valores possíveis de `status` (ex.: `concluida`).
6. **Sobre o caso de teste CT02 (`GET /health` → 503):** não é possível provocar esse status na instância principal sem alterar sua configuração. Por isso ele foi obtido numa instância auxiliar temporária, que roda o mesmo código na porta 3001 com `HEALTH_MEMORY_LIMIT_MB=1` e foi encerrada após o teste.

## Detalhamento dos testes

### CT01: `GET /health` → 200 (API saudável)

**Resultado:** ✅ Conforme. Status recebido: 200. Content-Type: `application/json; charset=utf-8`.

**1) Requisição enviada**

```http
GET http://localhost:3000/health

```

**2) JSON Schema esperado** (com os `$ref` resolvidos)

```json
{
  "type": "object",
  "properties": {
    "status": {
      "type": "string",
      "enum": [
        "UP",
        "DOWN"
      ]
    },
    "timestamp": {
      "type": "string",
      "format": "date-time"
    },
    "uptimeSeconds": {
      "type": "integer"
    },
    "version": {
      "type": "string"
    },
    "checks": {
      "type": "object",
      "properties": {
        "database": {
          "type": "object",
          "properties": {
            "status": {
              "type": "string",
              "enum": [
                "up",
                "down"
              ]
            },
            "users": {
              "type": "integer"
            },
            "products": {
              "type": "integer"
            },
            "purchases": {
              "type": "integer"
            }
          }
        },
        "memory": {
          "type": "object",
          "properties": {
            "status": {
              "type": "string",
              "enum": [
                "up",
                "down"
              ]
            },
            "rssMb": {
              "type": "number"
            },
            "heapUsedMb": {
              "type": "number"
            },
            "heapTotalMb": {
              "type": "number"
            },
            "limitMb": {
              "type": "integer"
            }
          }
        }
      }
    }
  }
}
```

**3) JSON recebido no corpo da resposta**

```json
{
  "status": "UP",
  "timestamp": "2026-12-03T00:41:03.502Z",
  "uptimeSeconds": 3084,
  "version": "1.0.0",
  "checks": {
    "database": {
      "status": "up",
      "users": 3,
      "products": 8,
      "purchases": 3
    },
    "memory": {
      "status": "up",
      "rssMb": 47.16,
      "heapUsedMb": 10.33,
      "heapTotalMb": 12.88,
      "limitMb": 512
    }
  }
}
```

**4) Possíveis erros identificados**

- Nenhuma violação do schema.


### CT02: `GET /health` → 503 (API com problemas (instância auxiliar com HEALTH_MEMORY_LIMIT_MB=1))

**Resultado:** ✅ Conforme. Status recebido: 503. Content-Type: `application/json; charset=utf-8`.

**1) Requisição enviada**

```http
GET http://localhost:3001/health

```

**2) JSON Schema esperado** (com os `$ref` resolvidos)

```json
{
  "type": "object",
  "properties": {
    "status": {
      "type": "string",
      "enum": [
        "UP",
        "DOWN"
      ]
    },
    "timestamp": {
      "type": "string",
      "format": "date-time"
    },
    "uptimeSeconds": {
      "type": "integer"
    },
    "version": {
      "type": "string"
    },
    "checks": {
      "type": "object",
      "properties": {
        "database": {
          "type": "object",
          "properties": {
            "status": {
              "type": "string",
              "enum": [
                "up",
                "down"
              ]
            },
            "users": {
              "type": "integer"
            },
            "products": {
              "type": "integer"
            },
            "purchases": {
              "type": "integer"
            }
          }
        },
        "memory": {
          "type": "object",
          "properties": {
            "status": {
              "type": "string",
              "enum": [
                "up",
                "down"
              ]
            },
            "rssMb": {
              "type": "number"
            },
            "heapUsedMb": {
              "type": "number"
            },
            "heapTotalMb": {
              "type": "number"
            },
            "limitMb": {
              "type": "integer"
            }
          }
        }
      }
    }
  }
}
```

**3) JSON recebido no corpo da resposta**

```json
{
  "status": "DOWN",
  "timestamp": "2026-12-03T00:41:03.506Z",
  "uptimeSeconds": 1,
  "version": "1.0.0",
  "checks": {
    "database": {
      "status": "up",
      "users": 3,
      "products": 8,
      "purchases": 3
    },
    "memory": {
      "status": "down",
      "rssMb": 57.71,
      "heapUsedMb": 9.21,
      "heapTotalMb": 16.13,
      "limitMb": 1
    }
  }
}
```

**4) Possíveis erros identificados**

- Nenhuma violação do schema.


### CT03: `POST /api/auth/register` → 201 (Usuário criado)

**Resultado:** ✅ Conforme. Status recebido: 201. Content-Type: `application/json; charset=utf-8`.

**1) Requisição enviada**

```http
POST http://localhost:3000/api/auth/register
Content-Type: application/json

{
  "name": "Ana Lima",
  "email": "ana.1796258463501@compras.com",
  "password": "ana12345"
}
```

**2) JSON Schema esperado** (com os `$ref` resolvidos)

```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "integer"
    },
    "name": {
      "type": "string"
    },
    "email": {
      "type": "string",
      "format": "email"
    },
    "role": {
      "type": "string",
      "enum": [
        "admin",
        "customer"
      ]
    },
    "createdAt": {
      "type": "string",
      "format": "date-time"
    }
  }
}
```

**3) JSON recebido no corpo da resposta**

```json
{
  "id": 4,
  "name": "Ana Lima",
  "email": "ana.1796258463501@compras.com",
  "role": "customer",
  "createdAt": "2026-12-03T00:41:03.573Z"
}
```

**4) Possíveis erros identificados**

- Nenhuma violação do schema.


### CT04: `POST /api/auth/register` → 400 (Dados inválidos (sem password))

**Resultado:** ✅ Conforme. Status recebido: 400. Content-Type: `application/json; charset=utf-8`.

**1) Requisição enviada**

```http
POST http://localhost:3000/api/auth/register
Content-Type: application/json

{
  "name": "Ana Lima",
  "email": "ana2.1796258463501@compras.com"
}
```

**2) JSON Schema esperado** (com os `$ref` resolvidos)

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "oneOf": [
        {
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        {
          "type": "object"
        }
      ]
    },
    "requestId": {
      "type": "string",
      "format": "uuid",
      "description": "Use para localizar o evento nos logs"
    }
  }
}
```

**3) JSON recebido no corpo da resposta**

```json
{
  "error": "Dados inválidos",
  "details": [
    "password deve ter ao menos 6 caracteres"
  ],
  "requestId": "384e14ee-6755-404f-ba37-93e31fdd836e"
}
```

**4) Possíveis erros identificados**

- Nenhuma violação do schema.


### CT05: `POST /api/auth/register` → 409 (E-mail já cadastrado)

**Resultado:** ✅ Conforme. Status recebido: 409. Content-Type: `application/json; charset=utf-8`.

**1) Requisição enviada**

```http
POST http://localhost:3000/api/auth/register
Content-Type: application/json

{
  "name": "Maria",
  "email": "maria@compras.com",
  "password": "maria123"
}
```

**2) JSON Schema esperado** (com os `$ref` resolvidos)

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "oneOf": [
        {
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        {
          "type": "object"
        }
      ]
    },
    "requestId": {
      "type": "string",
      "format": "uuid",
      "description": "Use para localizar o evento nos logs"
    }
  }
}
```

**3) JSON recebido no corpo da resposta**

```json
{
  "error": "E-mail já cadastrado",
  "requestId": "99a11a07-31f1-4635-888d-3065ada32245"
}
```

**4) Possíveis erros identificados**

- Nenhuma violação do schema.
- ℹ️ Observação: $.details: propriedade declarada no schema mas ausente na resposta

### CT06: `POST /api/auth/login` → 200 (Login realizado)

**Resultado:** ✅ Conforme. Status recebido: 200. Content-Type: `application/json; charset=utf-8`.

**1) Requisição enviada**

```http
POST http://localhost:3000/api/auth/login
Content-Type: application/json

{
  "email": "maria@compras.com",
  "password": "maria123"
}
```

**2) JSON Schema esperado** (com os `$ref` resolvidos)

```json
{
  "type": "object",
  "properties": {
    "token": {
      "type": "string"
    },
    "tokenType": {
      "type": "string"
    },
    "expiresIn": {
      "type": "string"
    },
    "user": {
      "type": "object",
      "properties": {
        "id": {
          "type": "integer"
        },
        "name": {
          "type": "string"
        },
        "email": {
          "type": "string",
          "format": "email"
        },
        "role": {
          "type": "string",
          "enum": [
            "admin",
            "customer"
          ]
        },
        "createdAt": {
          "type": "string",
          "format": "date-time"
        }
      }
    }
  }
}
```

**3) JSON recebido no corpo da resposta**

```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOjIsImVtYWlsIjoibWFyaWFAY29tcHJhcy5jb20iLCJyb2xlIjoiY3VzdG9tZXIiLCJpYXQiOjE3OTYyNTg0NjMsImV4cCI6MTc5NjI2MjA2M30.XiTc0uQU8wpkqJqe6Qw2OAzmqRhQiu-giQxeE4DCAlo",
  "tokenType": "Bearer",
  "expiresIn": "1h",
  "user": {
    "id": 2,
    "name": "Maria Silva",
    "email": "maria@compras.com",
    "role": "customer",
    "createdAt": "2026-12-02T23:49:41.244Z"
  }
}
```

**4) Possíveis erros identificados**

- Nenhuma violação do schema.


### CT07: `POST /api/auth/login` → 400 (Dados inválidos (sem password))

**Resultado:** ✅ Conforme. Status recebido: 400. Content-Type: `application/json; charset=utf-8`.

**1) Requisição enviada**

```http
POST http://localhost:3000/api/auth/login
Content-Type: application/json

{
  "email": "maria@compras.com"
}
```

**2) JSON Schema esperado** (com os `$ref` resolvidos)

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "oneOf": [
        {
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        {
          "type": "object"
        }
      ]
    },
    "requestId": {
      "type": "string",
      "format": "uuid",
      "description": "Use para localizar o evento nos logs"
    }
  }
}
```

**3) JSON recebido no corpo da resposta**

```json
{
  "error": "email e password são obrigatórios",
  "requestId": "7e012996-01cd-40ce-a9b4-73150b8081b0"
}
```

**4) Possíveis erros identificados**

- Nenhuma violação do schema.
- ℹ️ Observação: $.details: propriedade declarada no schema mas ausente na resposta

### CT08: `POST /api/auth/login` → 401 (Credenciais incorretas)

**Resultado:** ✅ Conforme. Status recebido: 401. Content-Type: `application/json; charset=utf-8`.

**1) Requisição enviada**

```http
POST http://localhost:3000/api/auth/login
Content-Type: application/json

{
  "email": "maria@compras.com",
  "password": "senhaerrada"
}
```

**2) JSON Schema esperado** (com os `$ref` resolvidos)

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "oneOf": [
        {
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        {
          "type": "object"
        }
      ]
    },
    "requestId": {
      "type": "string",
      "format": "uuid",
      "description": "Use para localizar o evento nos logs"
    }
  }
}
```

**3) JSON recebido no corpo da resposta**

```json
{
  "error": "E-mail ou senha inválidos",
  "requestId": "71297a25-afd0-448b-904b-7bf98f5d2554"
}
```

**4) Possíveis erros identificados**

- Nenhuma violação do schema.
- ℹ️ Observação: $.details: propriedade declarada no schema mas ausente na resposta

### CT09: `GET /api/users/me` → 200 (Usuário autenticado)

**Resultado:** ✅ Conforme. Status recebido: 200. Content-Type: `application/json; charset=utf-8`.

**1) Requisição enviada**

```http
GET http://localhost:3000/api/users/me
Authorization: Bearer eyJhbGciOiJI…
```

**2) JSON Schema esperado** (com os `$ref` resolvidos)

```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "integer"
    },
    "name": {
      "type": "string"
    },
    "email": {
      "type": "string",
      "format": "email"
    },
    "role": {
      "type": "string",
      "enum": [
        "admin",
        "customer"
      ]
    },
    "createdAt": {
      "type": "string",
      "format": "date-time"
    }
  }
}
```

**3) JSON recebido no corpo da resposta**

```json
{
  "id": 2,
  "name": "Maria Silva",
  "email": "maria@compras.com",
  "role": "customer",
  "createdAt": "2026-12-02T23:49:41.244Z"
}
```

**4) Possíveis erros identificados**

- Nenhuma violação do schema.


### CT10: `GET /api/users/me` → 401 (Sem token)

**Resultado:** ✅ Conforme. Status recebido: 401. Content-Type: `application/json; charset=utf-8`.

**1) Requisição enviada**

```http
GET http://localhost:3000/api/users/me

```

**2) JSON Schema esperado** (com os `$ref` resolvidos)

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "oneOf": [
        {
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        {
          "type": "object"
        }
      ]
    },
    "requestId": {
      "type": "string",
      "format": "uuid",
      "description": "Use para localizar o evento nos logs"
    }
  }
}
```

**3) JSON recebido no corpo da resposta**

```json
{
  "error": "Token não informado",
  "requestId": "45685cb4-92b1-413e-b7dc-cc600216bd24"
}
```

**4) Possíveis erros identificados**

- Nenhuma violação do schema.
- ℹ️ Observação: $.details: propriedade declarada no schema mas ausente na resposta

### CT11: `GET /api/products` → 200 (Lista de produtos)

**Resultado:** ✅ Conforme. Status recebido: 200. Content-Type: `application/json; charset=utf-8`.

**1) Requisição enviada**

```http
GET http://localhost:3000/api/products

```

**2) JSON Schema esperado** (com os `$ref` resolvidos)

```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "id": {
        "type": "integer"
      },
      "name": {
        "type": "string"
      },
      "description": {
        "type": "string"
      },
      "price": {
        "type": "number",
        "format": "float"
      },
      "stock": {
        "type": "integer"
      },
      "createdAt": {
        "type": "string",
        "format": "date-time"
      }
    }
  }
}
```

**3) JSON recebido no corpo da resposta**

```json
[
  {
    "id": 1,
    "name": "Arroz Branco 5kg",
    "description": "Arroz tipo 1, pacote de 5kg",
    "price": 27.9,
    "stock": 50,
    "createdAt": "2026-12-02T23:49:41.299Z"
  },
  {
    "id": 2,
    "name": "Feijão Carioca 1kg",
    "description": "Feijão carioca tipo 1",
    "price": 8.49,
    "stock": 80,
    "createdAt": "2026-12-02T23:49:41.299Z"
  },
  {
    "id": 3,
    "name": "Café Torrado 500g",
    "description": "Café torrado e moído",
    "price": 18.75,
    "stock": 30,
    "createdAt": "2026-12-02T23:49:41.299Z"
  },
  {
    "id": 4,
    "name": "Leite Integral 1L",
    "description": "Leite UHT integral",
    "price": 5.39,
    "stock": 120,
    "createdAt": "2026-12-02T23:49:41.299Z"
  },
  {
    "id": 5,
    "name": "Azeite Extra Virgem 500ml",
    "description": "Azeite de oliva extra virgem",
    "price": 39.9,
    "stock": 15,
    "createdAt": "2026-12-02T23:49:41.299Z"
  },
  {
    "id": 6,
    "name": "Sabão em Pó 1,6kg",
    "description": "Sabão em pó para roupas",
    "price": 22.5,
    "stock": 25,
    "createdAt": "2026-12-02T23:49:41.300Z"
  },
  {
    "id": 7,
    "name": "Papel Higiênico 12un",
    "description": "Folha dupla, 12 rolos",
    "price": 24.99,
    "stock": 40,
    "createdAt": "2026-12-02T23:49:41.300Z"
  },
  {
    "id": 8,
    "name": "Chocolate ao Leite 90g",
    "description": "Barra de chocolate ao leite",
    "price": 6.99,
    "stock": 0,
    "createdAt": "2026-12-02T23:49:41.300Z"
  }
]
```

**4) Possíveis erros identificados**

- Nenhuma violação do schema.


### CT12: `POST /api/products` → 201 (Produto criado (admin))

**Resultado:** ✅ Conforme. Status recebido: 201. Content-Type: `application/json; charset=utf-8`.

**1) Requisição enviada**

```http
POST http://localhost:3000/api/products
Authorization: Bearer eyJhbGciOiJI…
Content-Type: application/json

{
  "name": "Macarrão Espaguete 500g",
  "description": "Massa de sêmola",
  "price": 4.99,
  "stock": 100
}
```

**2) JSON Schema esperado** (com os `$ref` resolvidos)

```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "integer"
    },
    "name": {
      "type": "string"
    },
    "description": {
      "type": "string"
    },
    "price": {
      "type": "number",
      "format": "float"
    },
    "stock": {
      "type": "integer"
    },
    "createdAt": {
      "type": "string",
      "format": "date-time"
    }
  }
}
```

**3) JSON recebido no corpo da resposta**

```json
{
  "id": 9,
  "name": "Macarrão Espaguete 500g",
  "description": "Massa de sêmola",
  "price": 4.99,
  "stock": 100,
  "createdAt": "2026-12-03T00:41:03.716Z"
}
```

**4) Possíveis erros identificados**

- Nenhuma violação do schema.


### CT13: `POST /api/products` → 400 (Dados inválidos (sem name/price))

**Resultado:** ✅ Conforme. Status recebido: 400. Content-Type: `application/json; charset=utf-8`.

**1) Requisição enviada**

```http
POST http://localhost:3000/api/products
Authorization: Bearer eyJhbGciOiJI…
Content-Type: application/json

{
  "description": "Sem nome e sem preço"
}
```

**2) JSON Schema esperado** (com os `$ref` resolvidos)

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "oneOf": [
        {
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        {
          "type": "object"
        }
      ]
    },
    "requestId": {
      "type": "string",
      "format": "uuid",
      "description": "Use para localizar o evento nos logs"
    }
  }
}
```

**3) JSON recebido no corpo da resposta**

```json
{
  "error": "Dados inválidos",
  "details": [
    "name é obrigatório",
    "price deve ser um número maior que zero"
  ],
  "requestId": "fc492fa9-660d-4e91-ba7e-973141aa21f6"
}
```

**4) Possíveis erros identificados**

- Nenhuma violação do schema.


### CT14: `POST /api/products` → 401 (Token inválido)

**Resultado:** ✅ Conforme. Status recebido: 401. Content-Type: `application/json; charset=utf-8`.

**1) Requisição enviada**

```http
POST http://localhost:3000/api/products
Authorization: Bearer token-invali…
Content-Type: application/json

{
  "name": "X",
  "price": 1
}
```

**2) JSON Schema esperado** (com os `$ref` resolvidos)

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "oneOf": [
        {
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        {
          "type": "object"
        }
      ]
    },
    "requestId": {
      "type": "string",
      "format": "uuid",
      "description": "Use para localizar o evento nos logs"
    }
  }
}
```

**3) JSON recebido no corpo da resposta**

```json
{
  "error": "Token inválido",
  "requestId": "787b0107-9e5f-4bf6-9e7e-dfaa12742e31"
}
```

**4) Possíveis erros identificados**

- Nenhuma violação do schema.
- ℹ️ Observação: $.details: propriedade declarada no schema mas ausente na resposta

### CT15: `POST /api/products` → 403 (Perfil customer sem permissão)

**Resultado:** ✅ Conforme. Status recebido: 403. Content-Type: `application/json; charset=utf-8`.

**1) Requisição enviada**

```http
POST http://localhost:3000/api/products
Authorization: Bearer eyJhbGciOiJI…
Content-Type: application/json

{
  "name": "X",
  "price": 1
}
```

**2) JSON Schema esperado** (com os `$ref` resolvidos)

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "oneOf": [
        {
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        {
          "type": "object"
        }
      ]
    },
    "requestId": {
      "type": "string",
      "format": "uuid",
      "description": "Use para localizar o evento nos logs"
    }
  }
}
```

**3) JSON recebido no corpo da resposta**

```json
{
  "error": "Acesso negado",
  "requestId": "5159babb-e756-4e5d-b33d-cc17c8077bf7"
}
```

**4) Possíveis erros identificados**

- Nenhuma violação do schema.
- ℹ️ Observação: $.details: propriedade declarada no schema mas ausente na resposta

### CT16: `GET /api/products/{id}` → 200 (Produto encontrado)

**Resultado:** ✅ Conforme. Status recebido: 200. Content-Type: `application/json; charset=utf-8`.

**1) Requisição enviada**

```http
GET http://localhost:3000/api/products/1

```

**2) JSON Schema esperado** (com os `$ref` resolvidos)

```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "integer"
    },
    "name": {
      "type": "string"
    },
    "description": {
      "type": "string"
    },
    "price": {
      "type": "number",
      "format": "float"
    },
    "stock": {
      "type": "integer"
    },
    "createdAt": {
      "type": "string",
      "format": "date-time"
    }
  }
}
```

**3) JSON recebido no corpo da resposta**

```json
{
  "id": 1,
  "name": "Arroz Branco 5kg",
  "description": "Arroz tipo 1, pacote de 5kg",
  "price": 27.9,
  "stock": 50,
  "createdAt": "2026-12-02T23:49:41.299Z"
}
```

**4) Possíveis erros identificados**

- Nenhuma violação do schema.


### CT17: `GET /api/products/{id}` → 400 (ID inválido)

**Resultado:** ✅ Conforme. Status recebido: 400. Content-Type: `application/json; charset=utf-8`.

**1) Requisição enviada**

```http
GET http://localhost:3000/api/products/abc

```

**2) JSON Schema esperado** (com os `$ref` resolvidos)

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "oneOf": [
        {
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        {
          "type": "object"
        }
      ]
    },
    "requestId": {
      "type": "string",
      "format": "uuid",
      "description": "Use para localizar o evento nos logs"
    }
  }
}
```

**3) JSON recebido no corpo da resposta**

```json
{
  "error": "id deve ser um inteiro positivo",
  "requestId": "56db1014-dfe3-4b7c-b601-ef4e241731c2"
}
```

**4) Possíveis erros identificados**

- Nenhuma violação do schema.
- ℹ️ Observação: $.details: propriedade declarada no schema mas ausente na resposta

### CT18: `GET /api/products/{id}` → 404 (Produto inexistente)

**Resultado:** ✅ Conforme. Status recebido: 404. Content-Type: `application/json; charset=utf-8`.

**1) Requisição enviada**

```http
GET http://localhost:3000/api/products/9999

```

**2) JSON Schema esperado** (com os `$ref` resolvidos)

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "oneOf": [
        {
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        {
          "type": "object"
        }
      ]
    },
    "requestId": {
      "type": "string",
      "format": "uuid",
      "description": "Use para localizar o evento nos logs"
    }
  }
}
```

**3) JSON recebido no corpo da resposta**

```json
{
  "error": "Produto não encontrado",
  "requestId": "dc795de4-cab1-4633-a1a4-a0c015d8bfe7"
}
```

**4) Possíveis erros identificados**

- Nenhuma violação do schema.
- ℹ️ Observação: $.details: propriedade declarada no schema mas ausente na resposta

### CT19: `POST /api/purchases` → 201 (Compra realizada)

**Resultado:** ✅ Conforme. Status recebido: 201. Content-Type: `application/json; charset=utf-8`.

**1) Requisição enviada**

```http
POST http://localhost:3000/api/purchases
Authorization: Bearer eyJhbGciOiJI…
Content-Type: application/json

{
  "items": [
    {
      "productId": 1,
      "quantity": 2
    },
    {
      "productId": 4,
      "quantity": 6
    }
  ],
  "paymentMethod": "pix"
}
```

**2) JSON Schema esperado** (com os `$ref` resolvidos)

```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "integer"
    },
    "userId": {
      "type": "integer"
    },
    "items": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "productId": {
            "type": "integer"
          },
          "productName": {
            "type": "string"
          },
          "unitPrice": {
            "type": "number"
          },
          "quantity": {
            "type": "integer"
          },
          "subtotal": {
            "type": "number"
          }
        }
      }
    },
    "paymentMethod": {
      "type": "string"
    },
    "status": {
      "type": "string"
    },
    "total": {
      "type": "number"
    },
    "createdAt": {
      "type": "string",
      "format": "date-time"
    }
  }
}
```

**3) JSON recebido no corpo da resposta**

```json
{
  "id": 4,
  "userId": 2,
  "items": [
    {
      "productId": 1,
      "productName": "Arroz Branco 5kg",
      "unitPrice": 27.9,
      "quantity": 2,
      "subtotal": 55.8
    },
    {
      "productId": 4,
      "productName": "Leite Integral 1L",
      "unitPrice": 5.39,
      "quantity": 6,
      "subtotal": 32.34
    }
  ],
  "paymentMethod": "pix",
  "status": "concluida",
  "total": 88.14,
  "createdAt": "2026-12-03T00:41:03.731Z"
}
```

**4) Possíveis erros identificados**

- Nenhuma violação do schema.


### CT20: `POST /api/purchases` → 400 (Dados inválidos (items vazio))

**Resultado:** ✅ Conforme. Status recebido: 400. Content-Type: `application/json; charset=utf-8`.

**1) Requisição enviada**

```http
POST http://localhost:3000/api/purchases
Authorization: Bearer eyJhbGciOiJI…
Content-Type: application/json

{
  "items": [],
  "paymentMethod": "pix"
}
```

**2) JSON Schema esperado** (com os `$ref` resolvidos)

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "oneOf": [
        {
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        {
          "type": "object"
        }
      ]
    },
    "requestId": {
      "type": "string",
      "format": "uuid",
      "description": "Use para localizar o evento nos logs"
    }
  }
}
```

**3) JSON recebido no corpo da resposta**

```json
{
  "error": "Dados inválidos",
  "details": [
    "items deve ser uma lista com ao menos um produto"
  ],
  "requestId": "f63b21a0-7971-40ce-b9da-a6a5dafd087c"
}
```

**4) Possíveis erros identificados**

- Nenhuma violação do schema.


### CT21: `POST /api/purchases` → 401 (Sem token)

**Resultado:** ✅ Conforme. Status recebido: 401. Content-Type: `application/json; charset=utf-8`.

**1) Requisição enviada**

```http
POST http://localhost:3000/api/purchases
Content-Type: application/json

{
  "items": [
    {
      "productId": 1,
      "quantity": 1
    }
  ],
  "paymentMethod": "pix"
}
```

**2) JSON Schema esperado** (com os `$ref` resolvidos)

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "oneOf": [
        {
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        {
          "type": "object"
        }
      ]
    },
    "requestId": {
      "type": "string",
      "format": "uuid",
      "description": "Use para localizar o evento nos logs"
    }
  }
}
```

**3) JSON recebido no corpo da resposta**

```json
{
  "error": "Token não informado",
  "requestId": "fdd2f674-50a0-44b8-b7aa-b068f965d0d7"
}
```

**4) Possíveis erros identificados**

- Nenhuma violação do schema.
- ℹ️ Observação: $.details: propriedade declarada no schema mas ausente na resposta

### CT22: `POST /api/purchases` → 404 (Produto inexistente)

**Resultado:** ✅ Conforme. Status recebido: 404. Content-Type: `application/json; charset=utf-8`.

**1) Requisição enviada**

```http
POST http://localhost:3000/api/purchases
Authorization: Bearer eyJhbGciOiJI…
Content-Type: application/json

{
  "items": [
    {
      "productId": 9999,
      "quantity": 1
    }
  ],
  "paymentMethod": "pix"
}
```

**2) JSON Schema esperado** (com os `$ref` resolvidos)

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "oneOf": [
        {
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        {
          "type": "object"
        }
      ]
    },
    "requestId": {
      "type": "string",
      "format": "uuid",
      "description": "Use para localizar o evento nos logs"
    }
  }
}
```

**3) JSON recebido no corpo da resposta**

```json
{
  "error": "Produto 9999 não encontrado",
  "requestId": "7d84dded-e5ad-4f77-838d-80e182d0628e"
}
```

**4) Possíveis erros identificados**

- Nenhuma violação do schema.
- ℹ️ Observação: $.details: propriedade declarada no schema mas ausente na resposta

### CT23: `POST /api/purchases` → 422 (Estoque insuficiente (produto 8))

**Resultado:** ✅ Conforme. Status recebido: 422. Content-Type: `application/json; charset=utf-8`.

**1) Requisição enviada**

```http
POST http://localhost:3000/api/purchases
Authorization: Bearer eyJhbGciOiJI…
Content-Type: application/json

{
  "items": [
    {
      "productId": 8,
      "quantity": 1
    }
  ],
  "paymentMethod": "pix"
}
```

**2) JSON Schema esperado** (com os `$ref` resolvidos)

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "oneOf": [
        {
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        {
          "type": "object"
        }
      ]
    },
    "requestId": {
      "type": "string",
      "format": "uuid",
      "description": "Use para localizar o evento nos logs"
    }
  }
}
```

**3) JSON recebido no corpo da resposta**

```json
{
  "error": "Estoque insuficiente para o produto \"Chocolate ao Leite 90g\"",
  "details": {
    "productId": 8,
    "requested": 1,
    "available": 0
  },
  "requestId": "0e97c441-46c0-4eed-8ebf-59976fda84cf"
}
```

**4) Possíveis erros identificados**

- Nenhuma violação do schema.


### CT24: `GET /api/purchases` → 200 (Compras do usuário)

**Resultado:** ✅ Conforme. Status recebido: 200. Content-Type: `application/json; charset=utf-8`.

**1) Requisição enviada**

```http
GET http://localhost:3000/api/purchases
Authorization: Bearer eyJhbGciOiJI…
```

**2) JSON Schema esperado** (com os `$ref` resolvidos)

```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "id": {
        "type": "integer"
      },
      "userId": {
        "type": "integer"
      },
      "items": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "productId": {
              "type": "integer"
            },
            "productName": {
              "type": "string"
            },
            "unitPrice": {
              "type": "number"
            },
            "quantity": {
              "type": "integer"
            },
            "subtotal": {
              "type": "number"
            }
          }
        }
      },
      "paymentMethod": {
        "type": "string"
      },
      "status": {
        "type": "string"
      },
      "total": {
        "type": "number"
      },
      "createdAt": {
        "type": "string",
        "format": "date-time"
      }
    }
  }
}
```

**3) JSON recebido no corpo da resposta**

```json
[
  {
    "id": 1,
    "userId": 2,
    "items": [
      {
        "productId": 1,
        "productName": "Arroz Branco 5kg",
        "unitPrice": 27.9,
        "quantity": 1,
        "subtotal": 27.9
      },
      {
        "productId": 2,
        "productName": "Feijão Carioca 1kg",
        "unitPrice": 8.49,
        "quantity": 2,
        "subtotal": 16.98
      },
      {
        "productId": 4,
        "productName": "Leite Integral 1L",
        "unitPrice": 5.39,
        "quantity": 6,
        "subtotal": 32.34
      }
    ],
    "paymentMethod": "pix",
    "status": "concluida",
    "total": 77.22,
    "createdAt": "2026-11-20T14:32:00.000Z"
  },
  {
    "id": 2,
    "userId": 2,
    "items": [
      {
        "productId": 3,
        "productName": "Café Torrado 500g",
        "unitPrice": 18.75,
        "quantity": 2,
        "subtotal": 37.5
      },
      {
        "productId": 5,
        "productName": "Azeite Extra Virgem 500ml",
        "unitPrice": 39.9,
        "quantity": 1,
        "subtotal": 39.9
      }
    ],
    "paymentMethod": "cartao_credito",
    "status": "concluida",
    "total": 77.4,
    "createdAt": "2026-11-27T10:05:00.000Z"
  },
  {
    "id": 4,
    "userId": 2,
    "items": [
      {
        "productId": 1,
        "productName": "Arroz Branco 5kg",
        "unitPrice": 27.9,
        "quantity": 2,
        "subtotal": 55.8
      },
      {
        "productId": 4,
        "productName": "Leite Integral 1L",
        "unitPrice": 5.39,
        "quantity": 6,
        "subtotal": 32.34
      }
    ],
    "paymentMethod": "pix",
    "status": "concluida",
    "total": 88.14,
    "createdAt": "2026-12-03T00:41:03.731Z"
  }
]
```

**4) Possíveis erros identificados**

- Nenhuma violação do schema.


### CT25: `GET /api/purchases` → 401 (Token inválido)

**Resultado:** ✅ Conforme. Status recebido: 401. Content-Type: `application/json; charset=utf-8`.

**1) Requisição enviada**

```http
GET http://localhost:3000/api/purchases
Authorization: Bearer token-invali…
```

**2) JSON Schema esperado** (com os `$ref` resolvidos)

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "oneOf": [
        {
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        {
          "type": "object"
        }
      ]
    },
    "requestId": {
      "type": "string",
      "format": "uuid",
      "description": "Use para localizar o evento nos logs"
    }
  }
}
```

**3) JSON recebido no corpo da resposta**

```json
{
  "error": "Token inválido",
  "requestId": "19ca7f9d-6891-4765-9f8d-daafe170efa8"
}
```

**4) Possíveis erros identificados**

- Nenhuma violação do schema.
- ℹ️ Observação: $.details: propriedade declarada no schema mas ausente na resposta

### CT26: `GET /api/purchases/{id}` → 200 (Compra encontrada)

**Resultado:** ✅ Conforme. Status recebido: 200. Content-Type: `application/json; charset=utf-8`.

**1) Requisição enviada**

```http
GET http://localhost:3000/api/purchases/1
Authorization: Bearer eyJhbGciOiJI…
```

**2) JSON Schema esperado** (com os `$ref` resolvidos)

```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "integer"
    },
    "userId": {
      "type": "integer"
    },
    "items": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "productId": {
            "type": "integer"
          },
          "productName": {
            "type": "string"
          },
          "unitPrice": {
            "type": "number"
          },
          "quantity": {
            "type": "integer"
          },
          "subtotal": {
            "type": "number"
          }
        }
      }
    },
    "paymentMethod": {
      "type": "string"
    },
    "status": {
      "type": "string"
    },
    "total": {
      "type": "number"
    },
    "createdAt": {
      "type": "string",
      "format": "date-time"
    }
  }
}
```

**3) JSON recebido no corpo da resposta**

```json
{
  "id": 1,
  "userId": 2,
  "items": [
    {
      "productId": 1,
      "productName": "Arroz Branco 5kg",
      "unitPrice": 27.9,
      "quantity": 1,
      "subtotal": 27.9
    },
    {
      "productId": 2,
      "productName": "Feijão Carioca 1kg",
      "unitPrice": 8.49,
      "quantity": 2,
      "subtotal": 16.98
    },
    {
      "productId": 4,
      "productName": "Leite Integral 1L",
      "unitPrice": 5.39,
      "quantity": 6,
      "subtotal": 32.34
    }
  ],
  "paymentMethod": "pix",
  "status": "concluida",
  "total": 77.22,
  "createdAt": "2026-11-20T14:32:00.000Z"
}
```

**4) Possíveis erros identificados**

- Nenhuma violação do schema.


### CT27: `GET /api/purchases/{id}` → 400 (ID inválido)

**Resultado:** ✅ Conforme. Status recebido: 400. Content-Type: `application/json; charset=utf-8`.

**1) Requisição enviada**

```http
GET http://localhost:3000/api/purchases/abc
Authorization: Bearer eyJhbGciOiJI…
```

**2) JSON Schema esperado** (com os `$ref` resolvidos)

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "oneOf": [
        {
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        {
          "type": "object"
        }
      ]
    },
    "requestId": {
      "type": "string",
      "format": "uuid",
      "description": "Use para localizar o evento nos logs"
    }
  }
}
```

**3) JSON recebido no corpo da resposta**

```json
{
  "error": "id deve ser um inteiro positivo",
  "requestId": "e3a86d92-b69b-4695-a2e7-3e7952b1aeba"
}
```

**4) Possíveis erros identificados**

- Nenhuma violação do schema.
- ℹ️ Observação: $.details: propriedade declarada no schema mas ausente na resposta

### CT28: `GET /api/purchases/{id}` → 401 (Sem token)

**Resultado:** ✅ Conforme. Status recebido: 401. Content-Type: `application/json; charset=utf-8`.

**1) Requisição enviada**

```http
GET http://localhost:3000/api/purchases/1

```

**2) JSON Schema esperado** (com os `$ref` resolvidos)

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "oneOf": [
        {
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        {
          "type": "object"
        }
      ]
    },
    "requestId": {
      "type": "string",
      "format": "uuid",
      "description": "Use para localizar o evento nos logs"
    }
  }
}
```

**3) JSON recebido no corpo da resposta**

```json
{
  "error": "Token não informado",
  "requestId": "5d960280-d415-47c8-98e5-cb674494df73"
}
```

**4) Possíveis erros identificados**

- Nenhuma violação do schema.
- ℹ️ Observação: $.details: propriedade declarada no schema mas ausente na resposta

### CT29: `GET /api/purchases/{id}` → 404 (Compra de outro usuário)

**Resultado:** ✅ Conforme. Status recebido: 404. Content-Type: `application/json; charset=utf-8`.

**1) Requisição enviada**

```http
GET http://localhost:3000/api/purchases/3
Authorization: Bearer eyJhbGciOiJI…
```

**2) JSON Schema esperado** (com os `$ref` resolvidos)

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "oneOf": [
        {
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        {
          "type": "object"
        }
      ]
    },
    "requestId": {
      "type": "string",
      "format": "uuid",
      "description": "Use para localizar o evento nos logs"
    }
  }
}
```

**3) JSON recebido no corpo da resposta**

```json
{
  "error": "Compra não encontrada",
  "requestId": "0cc4674f-ff3f-493b-807d-5694b56e55aa"
}
```

**4) Possíveis erros identificados**

- Nenhuma violação do schema.
- ℹ️ Observação: $.details: propriedade declarada no schema mas ausente na resposta

---
*Tokens JWT nas requisições foram truncados no relatório.*
