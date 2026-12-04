const productRepository = require('../repositories/productRepository');
const purchaseRepository = require('../repositories/purchaseRepository');
const Purchase = require('../models/Purchase');
const AppError = require('../utils/AppError');
const { createLogger } = require('../utils/logger');

const log = createLogger('Service:Purchase');

function validatePayload({ items, paymentMethod } = {}) {
  const errors = [];
  if (!Array.isArray(items) || items.length === 0) {
    errors.push('items deve ser uma lista com ao menos um produto');
  } else {
    items.forEach((item, i) => {
      if (!item || !Number.isInteger(item.productId) || item.productId <= 0) {
        errors.push(`items[${i}].productId deve ser um inteiro positivo`);
      }
      if (!item || !Number.isInteger(item.quantity) || item.quantity <= 0) {
        errors.push(`items[${i}].quantity deve ser um inteiro positivo`);
      }
    });
  }
  if (!Purchase.PAYMENT_METHODS.includes(paymentMethod)) {
    errors.push(`paymentMethod deve ser um de: ${Purchase.PAYMENT_METHODS.join(', ')}`);
  }
  return errors;
}

/** Soma quantidades de itens repetidos (mesmo productId). */
function groupItems(items) {
  const grouped = new Map();
  for (const { productId, quantity } of items) {
    grouped.set(productId, (grouped.get(productId) || 0) + quantity);
  }
  return [...grouped.entries()].map(([productId, quantity]) => ({ productId, quantity }));
}

function create(userId, payload) {
  log.debug('Iniciando realização de compra', { userId, payload });

  const errors = validatePayload(payload);
  if (errors.length) {
    log.warn('Compra rejeitada por dados inválidos', { userId, errors });
    throw AppError.badRequest('Dados inválidos', errors);
  }

  const items = groupItems(payload.items);

  // 1ª etapa: valida todos os itens antes de alterar qualquer estoque
  const resolved = items.map(({ productId, quantity }) => {
    const product = productRepository.findById(productId);
    if (!product) {
      log.warn('Compra rejeitada: produto inexistente', { userId, productId });
      throw AppError.notFound(`Produto ${productId} não encontrado`);
    }
    if (!product.hasStock(quantity)) {
      log.warn('Compra rejeitada: estoque insuficiente', {
        userId, productId, requested: quantity, available: product.stock,
      });
      throw AppError.unprocessable(`Estoque insuficiente para o produto "${product.name}"`, {
        productId, requested: quantity, available: product.stock,
      });
    }
    return { product, quantity };
  });

  // 2ª etapa: baixa de estoque e registro da compra
  resolved.forEach(({ product, quantity }) => {
    productRepository.updateStock(product.id, product.stock - quantity);
  });

  const purchase = purchaseRepository.create({
    userId,
    paymentMethod: payload.paymentMethod,
    items: resolved.map(({ product, quantity }) => ({
      productId: product.id,
      productName: product.name,
      unitPrice: product.price,
      quantity,
    })),
  });

  log.info('Compra realizada com sucesso', {
    purchaseId: purchase.id, userId, total: purchase.total, itemCount: purchase.items.length,
  });
  return purchase;
}

function listByUser(userId) {
  const purchases = purchaseRepository.findByUserId(userId);
  log.info('Compras do usuário listadas', { userId, count: purchases.length });
  return purchases;
}

function getById(userId, purchaseId) {
  const purchase = purchaseRepository.findById(purchaseId);
  // Retorna 404 também quando a compra é de outro usuário, para não revelar sua existência
  if (!purchase || purchase.userId !== userId) {
    log.warn('Compra não encontrada para o usuário', { userId, purchaseId, exists: Boolean(purchase) });
    throw AppError.notFound('Compra não encontrada');
  }
  return purchase;
}

module.exports = { create, listByUser, getById };
