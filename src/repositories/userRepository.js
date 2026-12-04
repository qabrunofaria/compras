const { db, nextId } = require('../database/memoryDb');
const User = require('../models/User');
const { createLogger } = require('../utils/logger');

const log = createLogger('Repository:User');

function findById(id) {
  log.debug('Buscando usuário por id', { id });
  return db.users.find((u) => u.id === id) || null;
}

function findByEmail(email) {
  log.debug('Buscando usuário por e-mail', { email });
  const normalized = String(email).toLowerCase();
  return db.users.find((u) => u.email === normalized) || null;
}

function create(data) {
  const user = new User({ ...data, id: nextId('users'), email: String(data.email).toLowerCase() });
  db.users.push(user);
  log.info('Usuário inserido', { id: user.id, email: user.email });
  return user;
}

module.exports = { findById, findByEmail, create };
