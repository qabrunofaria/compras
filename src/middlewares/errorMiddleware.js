const AppError = require('../utils/AppError');
const requestContext = require('../utils/requestContext');
const { createLogger } = require('../utils/logger');

const log = createLogger('Middleware:Error');

function notFoundHandler(req, res, next) {
  next(AppError.notFound(`Rota ${req.method} ${req.originalUrl} não encontrada`));
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const { requestId } = requestContext.get();

  // JSON malformado no corpo da requisição
  if (err.type === 'entity.parse.failed') {
    log.warn('Corpo da requisição com JSON inválido', { reason: err.message });
    return res.status(400).json({ error: 'JSON inválido no corpo da requisição', requestId });
  }

  if (err instanceof AppError) {
    log.warn('Erro de negócio tratado', { status: err.statusCode, message: err.message, details: err.details });
    return res.status(err.statusCode).json({
      error: err.message,
      ...(err.details ? { details: err.details } : {}),
      requestId,
    });
  }

  log.error('Erro inesperado', { error: err, method: req.method, url: req.originalUrl });
  res.status(500).json({ error: 'Erro interno do servidor', requestId });
}

module.exports = { notFoundHandler, errorHandler };
