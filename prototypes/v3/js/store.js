// js/store.js — Nyange v3 global state

const Store = {
  session: {
    userId: 'USER-001',
    displayName: 'Demo User',
    phone: '+254712345678',
    outletId: 'OUTLET-001',
    grants: [],
  },
  cart: [],
  notificationCount: 3,

  has(action) {
    return this.session.grants.includes(action);
  },

  setPreset(name) {
    this.session.grants = GRANT_PRESETS[name] || [];
    // Set display name based on preset
    const names = {
      customer: 'Amina Ochieng',
      operator: 'James Kariuki',
      delivery: 'David Kamau',
      cash_super: 'Grace Wanjiru',
      catalog_admin: 'Admin User',
      outlet_admin: 'Admin User',
      perm_admin: 'Admin User',
    };
    this.session.displayName = names[name] || 'Demo User';
    this.cart = [];
    Router.replace('home', {});
    m.redraw();
  },

  // Cart operations
  addToCart(productId, qty) {
    const existing = this.cart.find(c => c.productId === productId);
    if (existing) {
      existing.qty += qty;
    } else {
      const product = getProduct(productId);
      this.cart.push({
        productId: productId,
        name: product.name,
        price_minor: product.price_minor,
        qty: qty,
        vendor: product.vendor,
        size: product.size,
      });
    }
  },

  removeFromCart(productId) {
    this.cart = this.cart.filter(c => c.productId !== productId);
  },

  updateCartQty(productId, qty) {
    const item = this.cart.find(c => c.productId === productId);
    if (item) {
      if (qty <= 0) {
        this.removeFromCart(productId);
      } else {
        item.qty = qty;
      }
    }
  },

  cartTotal() {
    return this.cart.reduce((sum, item) => sum + item.price_minor * item.qty, 0);
  },

  cartCount() {
    return this.cart.reduce((sum, item) => sum + item.qty, 0);
  },

  clearCart() {
    this.cart = [];
  },
};

window.Store = Store;
