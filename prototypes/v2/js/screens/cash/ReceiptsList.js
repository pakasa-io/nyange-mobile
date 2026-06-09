var ReceiptsList = {
  oninit: function() {
    this.isLoading = true;
    this.receipts = [];
    var self = this;
    setTimeout(function() {
      self.receipts = MockData.CASH_RECEIPTS.slice();
      self.isLoading = false;
      m.redraw();
    }, 400);
  },
  view: function() {
    var self = this;
    return m('.screen', [
      m(TopBar, { title: 'Cash Receipts' }),
      m('.screen-body', [
        self.isLoading ? m(SkeletonList, { count: 3 })
        : self.receipts.length === 0
          ? m(EmptyState, { title: 'No receipts.', icon: 'banknotes' })
          : m('div', self.receipts.map(function(r) {
              return m('.card-row', { onclick: function() { Router.push('receipt-detail', { receipt: r }); } }, [
                m('.row-content', [
                  m('.row-title', r.receipt_no),
                  m('.row-subtitle', new Date(r.created_at).toLocaleDateString())
                ]),
                m('.row-end', [
                  m('span', { style: { fontWeight: 600, marginRight: '8px' } }, 'KES ' + (r.amount_minor / 100).toFixed(2)),
                  m('span.status-badge.' + (r.source_type === 'WALKIN_SALE' ? 'ACTIVE' : 'PENDING'), { style: { marginRight: '4px' } }, r.source_type === 'WALKIN_SALE' ? 'Walk-In' : 'COD'),
                  m(StatusBadge, { status: r.status })
                ])
              ]);
            }))
      ])
    ]);
  }
};
