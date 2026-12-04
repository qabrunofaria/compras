const bcrypt = require('bcryptjs');
const userRepository = require('../repositories/userRepository');
const productRepository = require('../repositories/productRepository');
const purchaseRepository = require('../repositories/purchaseRepository');
const User = require('../models/User');
const { createLogger } = require('../utils/logger');

const log = createLogger('Database:Seed');

const users = [
  { name: 'Administrador', email: 'admin@compras.com', password: 'admin123', role: User.ROLES.ADMIN },
  { name: 'Maria Silva', email: 'maria@compras.com', password: 'maria123', role: User.ROLES.CUSTOMER },
  { name: 'João Souza', email: 'joao@compras.com', password: 'joao123', role: User.ROLES.CUSTOMER },
];

const products = [
  { name: 'Arroz Branco 5kg', description: 'Arroz tipo 1, pacote de 5kg', price: 27.9, stock: 50 },
  { name: 'Feijão Carioca 1kg', description: 'Feijão carioca tipo 1', price: 8.49, stock: 80 },
  { name: 'Café Torrado 500g', description: 'Café torrado e moído', price: 18.75, stock: 30 },
  { name: 'Leite Integral 1L', description: 'Leite UHT integral', price: 5.39, stock: 120 },
  { name: 'Azeite Extra Virgem 500ml', description: 'Azeite de oliva extra virgem', price: 39.9, stock: 15 },
  { name: 'Sabão em Pó 1,6kg', description: 'Sabão em pó para roupas', price: 22.5, stock: 25 },
  { name: 'Papel Higiênico 12un', description: 'Folha dupla, 12 rolos', price: 24.99, stock: 40 },
  { name: 'Chocolate ao Leite 90g', description: 'Barra de chocolate ao leite', price: 6.99, stock: 0 },
];

function seed() {
  log.info('Carregando dados de teste');

  const createdUsers = users.map(({ password, ...data }) =>
    userRepository.create({ ...data, passwordHash: bcrypt.hashSync(password, 10) }));

  const p = products.map((data) => productRepository.create(data));
  const [, maria, joao] = createdUsers;

  const toItem = (product, quantity) =>
    ({ productId: product.id, productName: product.name, unitPrice: product.price, quantity });

  purchaseRepository.create({
    userId: maria.id,
    paymentMethod: 'pix',
    items: [toItem(p[0], 1), toItem(p[1], 2), toItem(p[3], 6)],
    createdAt: '2026-11-20T14:32:00.000Z',
  });
  purchaseRepository.create({
    userId: maria.id,
    paymentMethod: 'cartao_credito',
    items: [toItem(p[2], 2), toItem(p[4], 1)],
    createdAt: '2026-11-27T10:05:00.000Z',
  });
  purchaseRepository.create({
    userId: joao.id,
    paymentMethod: 'boleto',
    items: [toItem(p[5], 1), toItem(p[6], 2)],
    createdAt: '2026-11-28T18:47:00.000Z',
  });

  log.info('Dados de teste carregados', { users: createdUsers.length, products: p.length, purchases: 3 });
}

module.exports = seed;
