var ClaimedDetail = {
  oninit: function(vnode) {
    this.order = vnode.attrs.order;
    this.readyConfirmOpen = false;
    this.cancelConfirmOpen = false;
    this.isLoading = false;
  },
  view: function(vnode) {
    var self = this;
    var o = self.order;
    if (!o) return m('.screen', [m(TopBar, { title: 'Order Detail' }), m('.screen-body', [m('p', 'Order not found.')])]);
    var canMarkReady = o.status === 'CLAIMED';
    var canCancel = o.status === 'CLAIMED' || o.status === 'READY_FOR_PICKUP';
    var awaitingPickup = o.status === 'READY_FOR_PICKUP';
    var isTerminal = ['DELIVERED', 'CUSTOMER_CANCELLED', 'DELIVERY_FAILED'].indexOf(o.status) !== -1;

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
              m('.row-content', [m('.row-title', i.name), m('.row-subtitle', i.vendor + ' · ' + i.size + ' × ' + i.qty)]),
              m('.row-end', [m('span', { style: { fontWeight: 600 } }, 'KES ' + ((i.unit_price_minor * i.qty) / 100).toFixed(2))])
            ]);
          })
        ]),
        m('.detail-section', [
          m('h3', 'Delivery Address'),
          m('.detail-row', [m('.detail-label', 'Customer'), m('.detail-value', o.customer_name)]),
          m('.detail-row', [m('.detail-label', 'Phone'), m('.detail-value', o.phone)]),
          m('.detail-row', [m('.detail-label', 'Address'), m('.detail-value', o.address)]),
        ]),
        m('.detail-row', [m('.detail-label', 'Total'), m('.detail-value', { style: { fontWeight: 700 } }, 'KES ' + (o.total_minor / 100).toFixed(2))]),
        m('.detail-row', [m('.detail-label', 'Date'), m('.detail-value', new Date(o.created_at).toLocaleDateString())]),

        isTerminal ? null : m('div', { style: { marginTop: '16px' } }, [
          canMarkReady ? m('wa-button', { appearance: 'filled', style: { width: '100%', marginBottom: '8px' }, loading: self.isLoading, onclick: function() { self.readyConfirmOpen = true; } }, 'Mark Ready for Pickup') : null,
          awaitingPickup ? m('p', { style: { textAlign: 'center', color: '#059669', fontWeight: 500 } }, 'Awaiting Pickup') : null,
          canCancel ? m('wa-button', { appearance: 'outlined', style: { width: '100%', '--wa-color-primary-600': '#dc2626' }, onclick: function() { self.cancelConfirmOpen = true; } }, 'Release Order') : null
        ]),

        m(ConfirmDialog, {
          open: self.readyConfirmOpen,
          title: 'Mark order as ready?',
          body: 'Delivery agents will be notified. Ensure cylinders are packed and ready.',
          confirmLabel: 'Mark Ready',
          onCancel: function() { self.readyConfirmOpen = false; },
          onConfirm: function() {
            self.readyConfirmOpen = false;
            o.status = 'READY_FOR_PICKUP';
            MockData.TASKS.push({
              id: 'TASK-NEW', order_id: o.id, order_no: o.order_no, customer_name: o.customer_name,
              address: o.address, locality: o.locality, city: o.city, phone: o.phone,
              status: 'READY_FOR_PICKUP', assigned_agent_id: null, items: o.items,
              cash_to_collect_minor: o.total_minor, empties_to_return: o.items.length,
              created_at: new Date().toISOString(), outlet_id: Store.session.outletId
            });
          }
        }),
        m(ConfirmDialog, {
          open: self.cancelConfirmOpen,
          title: 'Release this order?',
          body: 'The order will return to the pending pool and your stock reservation will be released.',
          confirmLabel: 'Release',
          destructive: true,
          onCancel: function() { self.cancelConfirmOpen = false; },
          onConfirm: function() {
            self.cancelConfirmOpen = false;
            o.status = 'PENDING';
            Router.pop();
          }
        })
      ])
    ]);
  }
};
