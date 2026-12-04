const express = require('express');
const swaggerUi = require('swagger-ui-express');
const swaggerDocument = require('../docs/swagger.json');
const requestLogger = require('./middlewares/requestLogger');
const { notFoundHandler, errorHandler } = require('./middlewares/errorMiddleware');

// Cada controller registra suas próprias rotas e verbos HTTP
const healthController = require('./controllers/healthController');
const authController = require('./controllers/authController');
const userController = require('./controllers/userController');
const productController = require('./controllers/productController');
const purchaseController = require('./controllers/purchaseController');

const app = express();

app.use(requestLogger);
app.use(express.json());

app.use(healthController);

app.get('/api-docs.json', (req, res) => res.json(swaggerDocument));
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument, { customSiteTitle: 'API de Compras' }));

app.use('/api', authController, userController, productController, purchaseController);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
