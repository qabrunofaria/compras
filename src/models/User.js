const ROLES = Object.freeze({ ADMIN: 'admin', CUSTOMER: 'customer' });

class User {
  constructor({ id, name, email, passwordHash, role = ROLES.CUSTOMER, createdAt = new Date().toISOString() }) {
    this.id = id;
    this.name = name;
    this.email = email;
    this.passwordHash = passwordHash;
    this.role = role;
    this.createdAt = createdAt;
  }

  /** Representação pública: nunca expõe o hash da senha. */
  toJSON() {
    return { id: this.id, name: this.name, email: this.email, role: this.role, createdAt: this.createdAt };
  }
}

User.ROLES = ROLES;
module.exports = User;
