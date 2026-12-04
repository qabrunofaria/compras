const AppError = require('./AppError');

function parseId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw AppError.badRequest('id deve ser um inteiro positivo');
  return id;
}

module.exports = { parseId };
