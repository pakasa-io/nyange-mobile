var CashLedger = {
  oninit: function() {
    this.isLoading = true;
    this.entries = [];
    var self = this;
    setTimeout(function() {
      self.entries = MockData.LEDGER_ENTRIES.slice();
      self.isLoading = false;
      m.redraw();
    }, 400);
  },
  view: function() {
    var self = this;
    return m('.screen', [
      m(TopBar, { title: 'Cash Ledger' }),
      m('.screen-body', [
        self.isLoading ? m(SkeletonList, { count: 3 })
        : self.entries.length === 0
          ? m(EmptyState, { title: 'No cash ledger entries yet.', icon: 'banknotes' })
          : m('div', self.entries.map(function(e) {
              var deltaDisplay = (e.amount_delta_minor > 0 ? '+' : '') + 'KES ' + (e.amount_delta_minor / 100).toFixed(2);
              var deltaColor = e.amount_delta_minor > 0 ? '#059669' : '#dc2626';
              return m('.card-row', [
                m('.row-content', [
                  m('.row-title', e.entry_type),
                  m('.row-subtitle', e.owner_type)
                ]),
                m('.row-end', [
                  m('span', { style: { fontWeight: 600, color: deltaColor } }, deltaDisplay),
                  m('span', { style: { fontSize: '12px', color: '#999', marginLeft: '8px' } }, new Date(e.created_at).toLocaleDateString())
                ])
              ]);
            }))
      ])
    ]);
  }
};
