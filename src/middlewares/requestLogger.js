const crypto = require('crypto');
const requestContext = require('../utils/requestContext');
const { createLogger } = require('../utils/logger');

const log = createLogger('Middleware:Request');

/**
 * Gera um requestId para cada requisição (ou reaproveita o header X-Request-Id),
 * devolve-o no header de resposta e registra início/fim da requisição.
 */
function requestLogger(req, res, next) {
  const requestId = req.get('X-Request-Id') || crypto.randomUUID();
  const start = process.hrtime.bigint();
  res.setHeader('X-Request-Id', requestId);

  requestContext.run({ requestId }, () => {
    log.info('Requisição recebida', { method: req.method, url: req.originalUrl, ip: req.ip });

    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
      const meta = { method: req.method, url: req.originalUrl, status: res.statusCode, durationMs: +durationMs.toFixed(2) };
      if (res.statusCode >= 500) log.error('Requisição finalizada com erro', meta);
      else if (res.statusCode >= 400) log.warn('Requisição finalizada com falha do cliente', meta);
      else log.info('Requisição finalizada', meta);
    });

    next();
  });
}

module.exports = requestLogger;
