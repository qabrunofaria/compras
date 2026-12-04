const PAYMENT_METHODS = Object.freeze(['pix', 'cartao_credito', 'cartao_debito', 'boleto']);
const STATUS = Object.freeze({ COMPLETED: 'concluida' });

class PurchaseItem {
  constructor({ productId, productName, unitPrice, quantity }) {
    this.productId = productId;
    this.productName = productName;
    this.unitPrice = unitPrice;
    this.quantity = quantity;
    this.subtotal = round(unitPrice * quantity);
  }
}

class Purchase {
  constructor({ id, userId, items = [], paymentMethod, status = STATUS.COMPLETED, createdAt = new Date().toISOString() }) {
    this.id = id;
    this.userId = userId;
    this.items = items.map((item) => (item instanceof PurchaseItem ? item : new PurchaseItem(item)));
    this.paymentMethod = paymentMethod;
    this.status = status;
    this.total = round(this.items.reduce((sum, item) => sum + item.subtotal, 0));
    this.createdAt = createdAt;
  }
}

function round(value) {
  return Math.round(value * 100) / 100;
}

Purchase.PAYMENT_METHODS = PAYMENT_METHODS;
Purchase.STATUS = STATUS;
Purchase.PurchaseItem = PurchaseItem;
module.exports = Purchase;
