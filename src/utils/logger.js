const fs = require('fs');
const path = require('path');
const config = require('../config');
const requestContext = require('./requestContext');

const LEVELS = { error: 0, warn: 1, info: 2, debug: 3 };
const currentLevel = LEVELS[config.log.level] ?? LEVELS.debug;

fs.mkdirSync(config.log.dir, { recursive: true });
const logFile = path.join(config.log.dir, config.log.file);
const fileStream = fs.createWriteStream(logFile, { flags: 'a' });

const COLORS = { error: '\x1b[31m', warn: '\x1b[33m', info: '\x1b[36m', debug: '\x1b[90m' };
const RESET = '\x1b[0m';

function serializeError(err) {
  return { name: err.name, message: err.message, stack: err.stack };
}

function normalizeMeta(meta) {
  if (!meta) return undefined;
  if (meta instanceof Error) return { error: serializeError(meta) };
  const result = {};
  for (const [key, value] of Object.entries(meta)) {
    result[key] = value instanceof Error ? serializeError(value) : value;
  }
  return result;
}

function write(level, layer, message, meta) {
  if (LEVELS[level] > currentLevel) return;

  const { requestId, userId } = requestContext.get();
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    layer,
    requestId,
    userId,
    message,
    ...(meta ? { meta: normalizeMeta(meta) } : {}),
  };

  // Arquivo: uma linha JSON por evento (fácil de filtrar com grep/jq)
  fileStream.write(JSON.stringify(entry) + '\n');

  // Console: formato legível
  const reqTag = requestId ? ` [req:${requestId}]` : '';
  const metaTag = meta ? ' ' + JSON.stringify(entry.meta) : '';
  const line = `${entry.timestamp} ${COLORS[level]}${level.toUpperCase().padEnd(5)}${RESET} [${layer}]${reqTag} ${message}${metaTag}`;
  (level === 'error' ? console.error : console.log)(line);
}

/**
 * Cria um logger vinculado a uma camada da aplicação.
 * Ex.: const log = createLogger('Service:Purchase');
 */
function createLogger(layer) {
  return {
    error: (message, meta) => write('error', layer, message, meta),
    warn: (message, meta) => write('warn', layer, message, meta),
    info: (message, meta) => write('info', layer, message, meta),
    debug: (message, meta) => write('debug', layer, message, meta),
  };
}

module.exports = { createLogger, logFile };
