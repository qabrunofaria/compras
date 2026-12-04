const authService = require('../services/authService');
const AppError = require('../utils/AppError');
const requestContext = require('../utils/requestContext');
const { createLogger } = require('../utils/logger');

const log = createLogger('Middleware:Auth');

/** Exige um token JWT válido no header Authorization: Bearer <token>. */
function authenticate(req, res, next) {
  const header = req.get('Authorization') || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    log.warn('Requisição sem token Bearer', { url: req.originalUrl });
    return next(AppError.unauthorized('Token não informado'));
  }

  const payload = authService.verifyToken(token);
  req.user = { id: payload.sub, email: payload.email, role: payload.role };
  requestContext.get().userId = req.user.id;
  log.debug('Usuário autenticado', { userId: req.user.id, role: req.user.role });
  next();
}

/** Restringe o acesso a determinados perfis (ex.: 'admin'). */
function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      log.warn('Acesso negado por perfil', { userId: req.user?.id, role: req.user?.role, required: roles });
      return next(AppError.forbidden());
    }
    next();
  };
}

module.exports = { authenticate, authorize };
