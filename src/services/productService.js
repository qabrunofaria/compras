const productRepository = require('../repositories/productRepository');
const AppError = require('../utils/AppError');
const { createLogger } = require('../utils/logger');

const log = createLogger('Service:Product');

function list(filters) {
  const products = productRepository.findAll(filters);
  log.info('Produtos listados', { count: products.length });
  return products;
}

function getById(id) {
  const product = productRepository.findById(id);
  if (!product) {
    log.warn('Produto não encontrado', { id });
    throw AppError.notFound('Produto não encontrado');
  }
  return product;
}

function create({ name, description, price, stock } = {}) {
  const errors = [];
  if (!name || typeof name !== 'string' || !name.trim()) errors.push('name é obrigatório');
  if (typeof price !== 'number' || !(price > 0)) errors.push('price deve ser um número maior que zero');
  if (stock !== undefined && (!Number.isInteger(stock) || stock < 0)) errors.push('stock deve ser um inteiro >= 0');
  if (description !== undefined && typeof description !== 'string') errors.push('description deve ser texto');
  if (errors.length) {
    log.warn('Criação de produto rejeitada', { errors });
    throw AppError.badRequest('Dados inválidos', errors);
  }

  const product = productRepository.create({ name: name.trim(), description, price, stock: stock ?? 0 });
  log.info('Produto criado', { productId: product.id });
  return product;
}

module.exports = { list, getById, create };
