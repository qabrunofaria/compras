const { Router } = require('express');
const productService = require('../services/productService');
const { authenticate, authorize } = require('../middlewares/authMiddleware');
const User = require('../models/User');
const { parseId } = require('../utils/parseId');
const { createLogger } = require('../utils/logger');

const log = createLogger('Controller:Product');
const router = Router();

// GET /api/products?name=
router.get('/products', (req, res) => {
  log.info('GET /products recebido', { query: req.query });
  res.json(productService.list({ name: req.query.name }));
});

// GET /api/products/:id
router.get('/products/:id', (req, res) => {
  log.info('GET /products/:id recebido', { id: req.params.id });
  res.json(productService.getById(parseId(req.params.id)));
});

// POST /api/products (somente admin)
router.post('/products', authenticate, authorize(User.ROLES.ADMIN), (req, res) => {
  log.info('POST /products recebido', { name: req.body?.name });
  const product = productService.create(req.body);
  res.status(201).json(product);
});

module.exports = router;
