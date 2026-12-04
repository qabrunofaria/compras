const { createLogger } = require('../utils/logger');

const log = createLogger('Database');

// Banco de dados em memória: os dados são perdidos ao reiniciar a aplicação.
const db = {
  users: [],
  products: [],
  purchases: [],
  sequences: { users: 0, products: 0, purchases: 0 },
};

function nextId(collection) {
  db.sequences[collection] += 1;
  return db.sequences[collection];
}

function reset() {
  db.users = [];
  db.products = [];
  db.purchases = [];
  db.sequences = { users: 0, products: 0, purchases: 0 };
  log.warn('Banco de dados em memória foi resetado');
}

module.exports = { db, nextId, reset };
