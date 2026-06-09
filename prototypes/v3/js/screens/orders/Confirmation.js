// js/screens/orders/Confirmation.js — order confirmation screen

const OrderConfirmation = {
  oninit(vnode) {
    this.orderId = 'ORD-' + Math.floor(1000 + Math.random() * 9000);
  },

  view(vnode) {
    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%', background:'#fff' } }, [
      m('div', { style: { flex:1, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', padding:'32px', textAlign:'center' } }, [
        m('div', { style: { fontSize:'72px', marginBottom:'16px' } }, '\u2705'),
        m('h2', { style: { fontSize:'22px', fontWeight:'600', margin:'0 0 8px' } }, 'Order Placed!'),
        m('p', { style: { fontSize:'14px', color:'#666', margin:'0 0 24px' } }, 'Your order has been placed successfully.'),
        m('div.card.bg-base-100.shadow-sm', { style: { padding:'16px', width:'100%' } }, [
          m('div', { style: { fontSize:'12px', color:'#999' } }, 'Order Number'),
          m('div', { style: { fontSize:'18px', fontWeight:'700' } }, '#' + this.orderId),
        ]),
        m('p', { style: { fontSize:'13px', color:'#999', marginTop:'16px' } }, 'You will be notified when your order is confirmed.'),
      ]),

      m('div', { style: { padding:'16px' } }, [
        m('button.btn.btn-primary.w-full', { onclick: () => Router.setTab('my-orders') }, 'View My Orders'),
        m('button.btn.btn-ghost.btn-sm.w-full', { style: { marginTop:'8px' }, onclick: () => Router.setTab('catalog') }, 'Continue Shopping'),
      ]),
    ]);
  }
};

Router.registry['order-confirmation'] = OrderConfirmation;
window.OrderConfirmation = OrderConfirmation;
