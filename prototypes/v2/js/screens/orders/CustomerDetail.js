var CustomerOrderDetail = {
  oninit: function(vnode) {
    this.order = vnode.attrs.order;
    this.confirmOpen = false;
  },
  canCancel: function() {
    return ['PENDING', 'CLAIMED', 'READY_FOR_PICKUP'].indexOf(this.order.status) !== -1;
  },
  view: function(vnode) {
    var self = this;
    var o = self.order;
    if (!o) return m('.screen', [m(TopBar, { title: 'Order' }), m('.screen-body', [m('p', 'Order not found.')])]);
    return m('.screen', [
      m(TopBar, { title: 'Order Detail' }),
      m('.screen-body', [
        m('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' } }, [
          m('h2', { style: { margin: 0 } }, o.order_no),
          m(StatusBadge, { status: o.status })
        ]),
        m('.detail-section', [
          m('h3', 'Items'),
          (o.items || []).map(function(i) {
            return m('.card-row', [
              m('.row-content', [m('.row-title', i.name || i.product_id), m('.row-subtitle', i.vendor + ' · ' + i.size + ' × ' + i.qty)]),
              m('.row-end', [m('span', { style: { fontWeight: 600 } }, 'KES ' + ((i.unit_price_minor * i.qty) / 100).toFixed(2))])
            ]);
          })
        ]),
        m('.detail-section', [
          m('h3', 'Delivery Area'),
          m('.detail-row', [m('.detail-label', 'Area'), m('.detail-value', o.locality + ', ' + o.city)]),
        ]),
        m('.detail-row', [m('.detail-label', 'Total'), m('.detail-value', { style: { fontWeight: 700 } }, 'KES ' + (o.total_minor / 100).toFixed(2))]),
        m('.detail-row', [m('.detail-label', 'Date'), m('.detail-value', new Date(o.created_at).toLocaleDateString())]),

        self.canCancel()
          ? m('wa-button', { appearance: 'outlined', style: { width: '100%', marginTop: '16px', '--wa-color-primary-600': '#dc2626' }, onclick: function() { self.confirmOpen = true; } }, 'Cancel Order')
          : null,

        m(ConfirmDialog, {
          open: self.confirmOpen,
          title: 'Cancel Order',
          body: 'Cancel this order? This cannot be undone.',
          confirmLabel: 'Yes, Cancel',
          destructive: true,
          onCancel: function() { self.confirmOpen = false; },
          onConfirm: function() {
            self.confirmOpen = false;
            o.status = 'CUSTOMER_CANCELLED';
          }
        })
      ])
    ]);
  }
};
