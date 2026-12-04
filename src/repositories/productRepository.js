const { db, nextId } = require('../database/memoryDb');
const Product = require('../models/Product');
const { createLogger } = require('../utils/logger');

const log = createLogger('Repository:Product');

function findAll({ name } = {}) {
  log.debug('Listando produtos', { filter: name });
  if (!name) return [...db.products];
  const term = name.toLowerCase();
  return db.products.filter((p) => p.name.toLowerCase().includes(term));
}

function findById(id) {
  log.debug('Buscando produto por id', { id });
  return db.products.find((p) => p.id === id) || null;
}

function create(data) {
  const product = new Product({ ...data, id: nextId('products') });
  db.products.push(product);
  log.info('Produto inserido', { id: product.id, name: product.name });
  return product;
}

function updateStock(id, newStock) {
  const product = findById(id);
  if (!product) return null;
  const previous = product.stock;
  product.stock = newStock;
  log.info('Estoque atualizado', { id, previous, current: newStock });
  return product;
}

module.exports = { findAll, findById, create, updateStock };
