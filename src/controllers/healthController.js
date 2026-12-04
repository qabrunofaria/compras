const { Router } = require('express');
const healthService = require('../services/healthService');
const { createLogger } = require('../utils/logger');

const log = createLogger('Controller:Health');
const router = Router();

// GET /health
router.get('/health', (req, res) => {
  log.debug('GET /health recebido');
  const health = healthService.getHealth();
  res.status(health.status === 'UP' ? 200 : 503).json(health);
});

module.exports = router;
