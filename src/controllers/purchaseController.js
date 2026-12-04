const { Router } = require('express');
const purchaseService = require('../services/purchaseService');
const { authenticate } = require('../middlewares/authMiddleware');
const { parseId } = require('../utils/parseId');
const { createLogger } = require('../utils/logger');

const log = createLogger('Controller:Purchase');
const router = Router();

// Todas as rotas de compra exigem autenticação
router.use('/purchases', authenticate);

// POST /api/purchases
router.post('/purchases', (req, res) => {
  log.info('POST /purchases recebido', { itemCount: req.body?.items?.length });
  const purchase = purchaseService.create(req.user.id, req.body);
  res.status(201).json(purchase);
});

// GET /api/purchases
router.get('/purchases', (req, res) => {
  log.info('GET /purchases recebido');
  res.json(purchaseService.listByUser(req.user.id));
});

// GET /api/purchases/:id
router.get('/purchases/:id', (req, res) => {
  log.info('GET /purchases/:id recebido', { id: req.params.id });
  res.json(purchaseService.getById(req.user.id, parseId(req.params.id)));
});

module.exports = router;
