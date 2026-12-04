const { Router } = require('express');
const authService = require('../services/authService');
const { createLogger } = require('../utils/logger');

const log = createLogger('Controller:Auth');
const router = Router();

// POST /api/auth/register
router.post('/auth/register', (req, res) => {
  log.info('POST /auth/register recebido', { email: req.body?.email });
  const user = authService.register(req.body);
  res.status(201).json(user);
});

// POST /api/auth/login
router.post('/auth/login', (req, res) => {
  log.info('POST /auth/login recebido', { email: req.body?.email });
  const result = authService.login(req.body);
  res.status(200).json(result);
});

module.exports = router;
