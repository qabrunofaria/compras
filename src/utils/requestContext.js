const { AsyncLocalStorage } = require('async_hooks');

// Guarda dados da requisição atual (ex.: requestId) para que qualquer
// camada consiga registrá-los nos logs sem precisar repassá-los manualmente.
const storage = new AsyncLocalStorage();

module.exports = {
  run: (context, callback) => storage.run(context, callback),
  get: () => storage.getStore() || {},
};
