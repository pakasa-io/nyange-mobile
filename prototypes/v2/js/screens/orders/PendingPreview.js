var PendingPreview = {
  oninit: function(vnode) {
    this.order = vnode.attrs.order;
    this.confirmOpen = false;
    this.isClaiming = false;
  },
  view: function(vnode) {
    var self = this;
    var o = self.order;
    if (!o) return m('.screen', [m(TopBar, { title: 'Order Preview' }), m('.screen-body', [m('p', 'Order not found.')])]);
    return m('.screen', [
      m(TopBar, { title: 'Order Preview' }),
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
        m('.detail-row', [m('.detail-label', 'Delivery Area'), m('.detail-value', o.locality + ', ' + o.city)]),
        m('.detail-row', [m('.detail-label', 'Total'), m('.detail-value', { style: { fontWeight: 700 } }, 'KES ' + (o.total_minor / 100).toFixed(2))]),

        m('wa-button', { appearance: 'filled', style: { width: '100%', marginTop: '16px' }, loading: self.isClaiming, onclick: function() { self.confirmOpen = true; } }, 'Claim Order'),

        m(ConfirmDialog, {
          open: self.confirmOpen,
          title: 'Claim this order?',
          body: 'Your outlet will commit to fulfilling this order. Stock will be reserved.',
          confirmLabel: 'Claim',
          loading: self.isClaiming,
          onCancel: function() { self.confirmOpen = false; },
          onConfirm: function() {
            self.isClaiming = true;
            self.confirmOpen = false;
            setTimeout(function() {
              self.isClaiming = false;
              o.status = 'CLAIMED';
              Router.push('claimed-detail', { order: o });
              m.redraw();
            }, 500);
          }
        })
      ])
    ]);
  }
};
