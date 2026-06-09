var OrderConfirmation = {
  view: function(vnode) {
    var orderNo = vnode.attrs.orderNo || 'NYG-0000';
    var total = vnode.attrs.total || 0;
    return m('.screen', [
      m(TopBar, { hideBack: true }),
      m('.screen-body', { style: { textAlign: 'center' } }, [
        m('wa-icon', { name: 'check-circle', style: { fontSize: '64px', color: '#059669', marginTop: '32px' } }),
        m('h2', 'Order Placed!'),
        m('p', { style: { color: '#666' } }, 'Your order is now pending pickup by a nearby outlet.'),
        m('wa-card', { style: { margin: '16px', padding: '16px', textAlign: 'left' } }, [
          m('.detail-row', [m('.detail-label', 'Order Number'), m('.detail-value', orderNo)]),
          m('.detail-row', [m('.detail-label', 'Total'), m('.detail-value', { style: { fontWeight: 700 } }, 'KES ' + (total / 100).toFixed(2))]),
          m('.detail-row', [m('.detail-label', 'Payment'), m('.detail-value', 'Cash on Delivery')]),
        ]),
        m('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px', padding: '0 16px' } }, [
          m('wa-button', { appearance: 'filled', style: { width: '100%' }, onclick: function() { Router.setTab('my-orders', 'my-orders'); } }, 'View My Orders'),
          m('wa-button', { appearance: 'outlined', style: { width: '100%' }, onclick: function() { Router.resetTo('home'); } }, 'Back to Home')
        ])
      ])
    ]);
  }
};
