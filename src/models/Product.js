class Product {
  constructor({ id, name, description = '', price, stock = 0, createdAt = new Date().toISOString() }) {
    this.id = id;
    this.name = name;
    this.description = description;
    this.price = price;
    this.stock = stock;
    this.createdAt = createdAt;
  }

  hasStock(quantity) {
    return this.stock >= quantity;
  }
}

module.exports = Product;
