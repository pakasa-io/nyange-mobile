var WalkInHistory = {
  oninit: function() {
    this.isLoading = true;
    this.sales = [];
    var self = this;
    setTimeout(function() {
      self.sales = MockData.WALKIN_SALES.slice();
      self.isLoading = false;
      m.redraw();
    }, 400);
  },
  view: function() {
    var self = this;
    return m('.screen', [
      m(TopBar, { title: 'Sale History' }),
      m('.screen-body', [
        self.isLoading ? m(SkeletonList, { count: 3 })
        : self.sales.length === 0
          ? m(EmptyState, { title: 'No sales recorded.', icon: 'banknotes' })
          : m('div', self.sales.map(function(s) {
              return m('.card-row', [
                m('.row-content', [
                  m('.row-title', s.sale_no),
                  m('.row-subtitle', new Date(s.created_at).toLocaleDateString())
                ]),
                m('.row-end', [
                  m('span', { style: { fontWeight: 600 } }, 'KES ' + (s.total_minor / 100).toFixed(2))
                ])
              ]);
            }))
      ])
    ]);
  }
};
