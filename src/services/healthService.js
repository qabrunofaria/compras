const { db } = require('../database/memoryDb');
const { createLogger } = require('../utils/logger');

const log = createLogger('Service:Health');

const MEMORY_LIMIT_MB = Number(process.env.HEALTH_MEMORY_LIMIT_MB) || 512;

function checkDatabase() {
  const ok = ['users', 'products', 'purchases'].every((c) => Array.isArray(db[c]));
  return {
    status: ok ? 'up' : 'down',
    users: db.users?.length ?? 0,
    products: db.products?.length ?? 0,
    purchases: db.purchases?.length ?? 0,
  };
}

function checkMemory() {
  const { rss, heapUsed, heapTotal } = process.memoryUsage();
  const toMb = (bytes) => +(bytes / 1024 / 1024).toFixed(2);
  return {
    status: toMb(rss) < MEMORY_LIMIT_MB ? 'up' : 'down',
    rssMb: toMb(rss),
    heapUsedMb: toMb(heapUsed),
    heapTotalMb: toMb(heapTotal),
    limitMb: MEMORY_LIMIT_MB,
  };
}

function getHealth() {
  const checks = { database: checkDatabase(), memory: checkMemory() };
  const healthy = Object.values(checks).every((c) => c.status === 'up');

  const result = {
    status: healthy ? 'UP' : 'DOWN',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    version: process.env.npm_package_version || require('../../package.json').version,
    checks,
  };

  if (healthy) log.debug('Health check OK');
  else log.error('Health check com falha', { checks });
  return result;
}

module.exports = { getHealth };
