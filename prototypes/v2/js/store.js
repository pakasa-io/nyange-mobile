var Store = (function() {
  var GRANT_PRESETS = {
    customer:    ['orders.create', 'notifications.read', 'notifications.mark_read', 'identity.me.read'],
    operator:    ['orders.pool.read','orders.claim','orders.mark_ready','orders.claim.cancel',
                  'inventory.read','inventory.adjust','inventory.movement.read',
                  'cash.walkin_sale.create','cash.receipt.read','cash.ledger.read','notifications.read'],
    delivery:    ['fulfillment.ready.read','fulfillment.task.assign','fulfillment.task.pickup',
                  'fulfillment.task.deliver','fulfillment.task.fail','fulfillment.task.read',
                  'cash.report.submit','notifications.read'],
    cash_super:  ['cash.report.accept','cash.receipt.read','cash.ledger.read',
                  'fulfillment.custody.reconcile','notifications.read'],
    catalog_admin:['catalog.vendor.create','catalog.vendor.update','catalog.product.create',
                  'catalog.product.update','catalog.price.update','notifications.read'],
    outlet_admin:['outlets.create','outlets.update','outlets.activate','outlets.suspend',
                  'outlets.close','outlets.read','notifications.read'],
    perm_admin:  ['identity.permission.grant','identity.permission.revoke',
                  'identity.permission.read','identity.user.read','notifications.read'],
  };

  var session = {
    userId: 'USER-001',
    displayName: 'Demo User',
    phone: '+254711001001',
    outletId: 'OUTLET-001',
    grants: [],
    preset: null
  };

  var cart = [];

  var notificationCount = 0;

  function has(action) {
    return session.grants.indexOf(action) !== -1;
  }

  function hasAny(actions) {
    for (var i = 0; i < actions.length; i++) {
      if (has(actions[i])) return true;
    }
    return false;
  }

  function setPreset(name) {
    session.grants = GRANT_PRESETS[name] || [];
    session.preset = name;
    notificationCount = Math.floor(Math.random() * 5) + 1;
    if (name === 'customer') {
      session.userId = 'USER-001';
      session.displayName = 'Amina Ochieng';
    } else if (name === 'operator') {
      session.userId = 'USER-003';
      session.displayName = 'Grace Wanjiru';
    } else if (name === 'delivery') {
      session.userId = 'USER-002';
      session.displayName = 'David Kamau';
    } else if (name === 'cash_super') {
      session.userId = 'USER-003';
      session.displayName = 'Grace Wanjiru';
    } else if (name === 'catalog_admin') {
      session.userId = 'USER-003';
      session.displayName = 'Grace Wanjiru';
    } else if (name === 'outlet_admin') {
      session.userId = 'USER-003';
      session.displayName = 'Grace Wanjiru';
    } else if (name === 'perm_admin') {
      session.userId = 'USER-003';
      session.displayName = 'Grace Wanjiru';
    }
  }

  function addToCart(product, qty) {
    qty = qty || 1;
    var existing = null;
    for (var i = 0; i < cart.length; i++) {
      if (cart[i].product_id === product.id) { existing = cart[i]; break; }
    }
    if (existing) {
      existing.quantity += qty;
    } else {
      cart.push({
        product_id: product.id,
        product_name: product.name,
        vendor_name: product.vendor,
        size_code: product.size,
        unit_price_minor: product.price_minor,
        currency: 'KES',
        quantity: qty
      });
    }
  }

  function removeFromCart(productId) {
    for (var i = cart.length - 1; i >= 0; i--) {
      if (cart[i].product_id === productId) { cart.splice(i, 1); break; }
    }
  }

  function updateCartQty(productId, qty) {
    for (var i = 0; i < cart.length; i++) {
      if (cart[i].product_id === productId) { cart[i].quantity = qty; break; }
    }
  }

  function clearCart() { cart.length = 0; }

  function cartTotal() {
    var total = 0;
    for (var i = 0; i < cart.length; i++) {
      total += cart[i].unit_price_minor * cart[i].quantity;
    }
    return total;
  }

  function getNotificationCount() {
    return notificationCount;
  }

  return {
    session: session,
    cart: cart,
    getNotificationCount: getNotificationCount,
    GRANT_PRESETS: GRANT_PRESETS,
    has: has,
    hasAny: hasAny,
    setPreset: setPreset,
    addToCart: addToCart,
    removeFromCart: removeFromCart,
    updateCartQty: updateCartQty,
    clearCart: clearCart,
    cartTotal: cartTotal
  };
})();
