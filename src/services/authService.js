const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config');
const userRepository = require('../repositories/userRepository');
const AppError = require('../utils/AppError');
const { createLogger } = require('../utils/logger');

const log = createLogger('Service:Auth');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;

function register({ name, email, password } = {}) {
  log.debug('Iniciando cadastro de usuário', { email });

  const errors = [];
  if (!name || typeof name !== 'string' || !name.trim()) errors.push('name é obrigatório');
  if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email)) errors.push('email inválido');
  if (!password || typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    errors.push(`password deve ter ao menos ${MIN_PASSWORD_LENGTH} caracteres`);
  }
  if (errors.length) {
    log.warn('Cadastro rejeitado por dados inválidos', { email, errors });
    throw AppError.badRequest('Dados inválidos', errors);
  }

  if (userRepository.findByEmail(email)) {
    log.warn('Cadastro rejeitado: e-mail já cadastrado', { email });
    throw AppError.conflict('E-mail já cadastrado');
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const user = userRepository.create({ name: name.trim(), email, passwordHash });
  log.info('Usuário cadastrado com sucesso', { userId: user.id });
  return user;
}

function login({ email, password } = {}) {
  log.debug('Tentativa de login', { email });

  if (!email || !password) {
    log.warn('Login rejeitado: credenciais ausentes', { email });
    throw AppError.badRequest('email e password são obrigatórios');
  }

  const user = userRepository.findByEmail(email);
  if (!user || !bcrypt.compareSync(String(password), user.passwordHash)) {
    log.warn('Login falhou: credenciais inválidas', { email });
    throw AppError.unauthorized('E-mail ou senha inválidos');
  }

  const token = jwt.sign({ sub: user.id, email: user.email, role: user.role }, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
  });
  log.info('Login realizado com sucesso', { userId: user.id });
  return { token, tokenType: 'Bearer', expiresIn: config.jwt.expiresIn, user };
}

function verifyToken(token) {
  try {
    return jwt.verify(token, config.jwt.secret);
  } catch (err) {
    log.warn('Token JWT inválido ou expirado', { reason: err.message });
    throw AppError.unauthorized(err.name === 'TokenExpiredError' ? 'Token expirado' : 'Token inválido');
  }
}

module.exports = { register, login, verifyToken };
