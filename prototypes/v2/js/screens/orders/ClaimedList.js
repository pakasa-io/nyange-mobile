var ClaimedList = {
  oninit: function() {
    this.isLoading = true;
    this.orders = [];
    var self = this;
    setTimeout(function() {
      self.orders = MockData.ORDERS.filter(function(o) { return o.status === 'CLAIMED' || o.status === 'READY_FOR_PICKUP'; });
      self.isLoading = false;
      m.redraw();
    }, 400);
  },
  view: function() {
    var self = this;
    return m('.screen', [
      m(TopBar, { title: 'Claimed Orders' }),
      m('.screen-body', [
        self.isLoading
          ? m(SkeletonList, { count: 3 })
          : self.orders.length === 0
            ? m(EmptyState, { title: 'No active orders.', icon: 'check-circle', body: 'Claim orders from the Pending tab.' })
            : m('div', self.orders.map(function(o) {
                return m('.card-row', { onclick: function() { Router.push('claimed-detail', { order: o }); } }, [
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
