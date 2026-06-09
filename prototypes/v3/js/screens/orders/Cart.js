// js/screens/orders/Cart.js — shopping cart

const Cart = {
  view(vnode) {
    const cartItems = Store.cart;
    const total = Store.cartTotal();

    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%' } }, [
      m(TopBar, { title: 'Cart (' + Store.cartCount() + ')', onBack: () => Router.pop() }),

      m('div', { style: { flex:1, overflowY:'auto', padding:'16px' } }, [
        cartItems.length === 0
          ? m(EmptyState, {
              icon: '\uD83D\uDED2',
              title: 'Your cart is empty',
              body: 'Browse the catalog to add products',
              actionLabel: 'Browse Catalog',
              onAction: () => Router.setTab('catalog'),
            })
          : cartItems.map(item => {
              const lineTotal = item.price_minor * item.qty;
              return m('div.card.bg-base-100.shadow-sm', { style: { padding:'12px', marginBottom:'8px' } }, [
                m('div', { style: { display:'flex', justifyContent:'space-between', alignItems:'flex-start' } }, [
                  m('div', { style: { flex:1 } }, [
                    m('div', { style: { fontWeight:'600', fontSize:'14px' } }, item.name),
                    m('div', { style: { fontSize:'12px', color:'#666' } }, item.vendor + ' \u00B7 ' + item.size),
                    m('div', { style: { fontWeight:'600', fontSize:'14px', marginTop:'4px', color:'var(--color-primary, #6750A4)' } }, formatKES(item.price_minor)),
                  ]),
                  m('button.btn.btn-ghost.btn-xs.btn-error', {
                    onclick: () => { Store.removeFromCart(item.productId); }
                  }, '\u2715'),
                ]),
                m('div', { style: { display:'flex', alignItems:'center', gap:'8px', marginTop:'8px' } }, [
                  m('button.btn.btn-outline.btn-xs.btn-circle', {
                    onclick: () => { Store.updateCartQty(item.productId, item.qty - 1); }
                  }, '-'),
                  m('span', { style: { fontWeight:'600', minWidth:'24px', textAlign:'center' } }, item.qty),
                  m('button.btn.btn-outline.btn-xs.btn-circle', {
                    onclick: () => { Store.updateCartQty(item.productId, item.qty + 1); }
                  }, '+'),
                  m('span', { style: { fontSize:'13px', color:'#666', marginLeft:'auto' } }, formatKES(lineTotal)),
                ]),
              ]);
            }),
      ]),

      cartItems.length > 0 ? m('div', { style: { padding:'16px', borderTop:'1px solid #eee' } }, [
        m('div', { style: { display:'flex', justifyContent:'space-between', marginBottom:'8px' } }, [
          m('span', { style: { fontWeight:'600' } }, 'Total'),
          m('span', { style: { fontWeight:'700', fontSize:'18px', color:'var(--color-primary, #6750A4)' } }, formatKES(total)),
        ]),
        m('button.btn.btn-primary.w-full', {
          disabled: !Store.has('orders.create'),
          onclick: () => Router.push('checkout'),
        }, Store.has('orders.create') ? 'Proceed to Checkout' : 'Login to Checkout'),
      ]) : null,
    ]);
  }
};

Router.registry['cart'] = Cart;
window.Cart = Cart;
