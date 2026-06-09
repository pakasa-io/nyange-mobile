var Cart = {
  view: function() {
    var items = Store.cart;
    var total = Store.cartTotal();
    return m('.screen', [
      m(TopBar, { title: 'Your Cart' }),
      m('.screen-body', [
        items.length === 0
          ? m(EmptyState, { title: 'Your cart is empty.', icon: 'basket', body: 'Add products to get started.', action: { label: 'Browse Products', onclick: function() { Router.push('catalog'); } } })
          : m('div', [
              m('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' } }, [
                m('span', { style: { color: '#666', fontSize: '13px' } }, items.length + ' item(s)'),
                m('wa-button', { appearance: 'plain', size: 'small', onclick: function() { Store.clearCart(); } }, 'Clear Cart')
              ]),
              items.map(function(item) {
                return m('wa-card', { style: { marginBottom: '12px', padding: '12px' } }, [
                  m('.row-title', item.product_name),
                  m('.row-subtitle', item.vendor_name + ' · ' + item.size_code),
                  m('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '8px' } }, [
                    m('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } }, [
                      m('wa-button', { appearance: 'outlined', size: 'small', onclick: function() { if (item.quantity > 1) { Store.updateCartQty(item.product_id, item.quantity - 1); } else { Store.removeFromCart(item.product_id); } } }, '-'),
                      m('span', { style: { fontWeight: 600 } }, String(item.quantity)),
                      m('wa-button', { appearance: 'outlined', size: 'small', onclick: function() { Store.updateCartQty(item.product_id, item.quantity + 1); } }, '+')
                    ]),
                    m('div', [
                      m('span', { style: { fontWeight: 600 } }, 'KES ' + ((item.unit_price_minor * item.quantity) / 100).toFixed(2)),
                      m('wa-button', { appearance: 'plain', size: 'small', style: { color: '#dc2626', marginLeft: '8px' }, onclick: function() { Store.removeFromCart(item.product_id); } }, 'Remove')
                    ])
                  ])
                ]);
              }),
              m('wa-divider'),
              m('div', { style: { display: 'flex', justifyContent: 'space-between', padding: '12px 0', fontWeight: 700 } }, [
                m('span', 'Total'),
                m('span', 'KES ' + (total / 100).toFixed(2))
              ]),
              m('p', { style: { fontSize: '12px', color: '#999', marginBottom: '8px' } }, 'Total is computed by the server at checkout. Prices may change if catalog updates before order placement.'),
              m('wa-button', { appearance: 'filled', style: { width: '100%' }, onclick: function() { Router.push('checkout'); } }, 'Proceed to Checkout')
            ])
      ])
    ]);
  }
};
