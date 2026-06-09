var PendingPool = {
  oninit: function() {
    this.isLoading = true;
    this.orders = [];
    var self = this;
    setTimeout(function() {
      self.orders = MockData.ORDERS.filter(function(o) { return o.status === 'PENDING'; });
      self.isLoading = false;
      m.redraw();
    }, 400);
  },
  view: function() {
    var self = this;
    return m('.screen', [
      m(TopBar, { title: 'Pending Orders' }),
      m('.screen-body', [
        self.isLoading
          ? m(SkeletonList, { count: 3 })
          : self.orders.length === 0
            ? m(EmptyState, { title: 'No pending orders right now.', icon: 'clipboard', body: 'Check back soon.' })
            : m('div', self.orders.map(function(o) {
                return m('.card-row', { onclick: function() { Router.push('pending-preview', { order: o }); } }, [
                  m('.row-content', [
                    m('.row-title', o.order_no),
                    m('.row-subtitle', o.locality + ', ' + o.city)
                  ]),
                  m('.row-end', [
                    m('span', { style: { fontWeight: 600 } }, 'KES ' + (o.total_minor / 100).toFixed(2)),
                    m(StatusBadge, { status: o.status })
                  ])
                ]);
              }))
      ])
    ]);
  }
};
