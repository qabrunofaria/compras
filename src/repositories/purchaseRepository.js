const { db, nextId } = require('../database/memoryDb');
const Purchase = require('../models/Purchase');
const { createLogger } = require('../utils/logger');

const log = createLogger('Repository:Purchase');

function findByUserId(userId) {
  log.debug('Listando compras do usuário', { userId });
  return db.purchases.filter((p) => p.userId === userId);
}

function findById(id) {
  log.debug('Buscando compra por id', { id });
  return db.purchases.find((p) => p.id === id) || null;
}

function create(data) {
  const purchase = new Purchase({ ...data, id: nextId('purchases') });
  db.purchases.push(purchase);
  log.info('Compra inserida', { id: purchase.id, userId: purchase.userId, total: purchase.total });
  return purchase;
}

module.exports = { findByUserId, findById, create };
