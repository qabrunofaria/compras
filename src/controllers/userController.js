const { Router } = require('express');
const userService = require('../services/userService');
const { authenticate } = require('../middlewares/authMiddleware');
const { createLogger } = require('../utils/logger');

const log = createLogger('Controller:User');
const router = Router();

// GET /api/users/me
router.get('/users/me', authenticate, (req, res) => {
  log.info('GET /users/me recebido');
  res.json(userService.getById(req.user.id));
});

module.exports = router;
