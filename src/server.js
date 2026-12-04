const app = require('./app');
const config = require('./config');
const seed = require('./database/seed');
const { createLogger, logFile } = require('./utils/logger');

const log = createLogger('Server');

process.on('unhandledRejection', (reason) => log.error('Promise rejeitada sem tratamento', { error: reason }));
process.on('uncaughtException', (err) => {
  log.error('Exceção não capturada; encerrando processo', { error: err });
  process.exit(1);
});

seed();

const server = app.listen(config.port, () => {
  log.info(`API de Compras rodando em http://localhost:${config.port}`);
  log.info(`Swagger disponível em http://localhost:${config.port}/api-docs`);
  log.info(`Logs gravados em ${logFile}`);
});

function shutdown(signal) {
  log.info(`Sinal ${signal} recebido, encerrando servidor`);
  server.close(() => process.exit(0));
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

module.exports = server;
