const userRepository = require('../repositories/userRepository');
const AppError = require('../utils/AppError');
const { createLogger } = require('../utils/logger');

const log = createLogger('Service:User');

function getById(id) {
  const user = userRepository.findById(id);
  if (!user) {
    log.warn('Usuário não encontrado', { id });
    throw AppError.notFound('Usuário não encontrado');
  }
  return user;
}

module.exports = { getById };
