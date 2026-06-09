var MyOrders = {
  oninit: function() {
    this.isLoading = true;
    this.orders = [];
    var self = this;
    setTimeout(function() {
      self.orders = MockData.ORDERS.slice();
      self.isLoading = false;
      m.redraw();
    }, 400);
  },
  view: function() {
    var self = this;
    return m('.screen', [
      m(TopBar, { title: 'My Orders' }),
      m('.screen-body', [
        self.isLoading
          ? m(SkeletonList, { count: 4 })
          : self.orders.length === 0
            ? m(EmptyState, { title: 'No orders yet.', icon: 'box', body: 'Orders you place will appear here.' })
            : m('div', self.orders.map(function(o) {
                return m('.card-row', { onclick: function() { Router.push('customer-order-detail', { order: o }); } }, [
                  m('.row-content', [
                    m('.row-title', o.order_no),
                    m('.row-subtitle', o.locality + ', ' + o.city + ' · KES ' + (o.total_minor / 100).toFixed(2))
                  ]),
                  m('.row-end', [m(StatusBadge, { status: o.status })])
                ]);
              }))
      ])
    ]);
  }
};
