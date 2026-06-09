var ReportNew = {
  oninit: function() {
    this.isLoading = true;
    this.receipts = [];
    this.selectedIds = [];
    var self = this;
    setTimeout(function() {
      self.receipts = MockData.CASH_RECEIPTS.filter(function(r) { return r.status === 'RECORDED' && r.source_type === 'ONLINE_COD'; });
      self.isLoading = false;
      m.redraw();
    }, 400);
  },
  view: function(vnode) {
    var self = this;
    var total = 0;
    for (var i = 0; i < self.selectedIds.length; i++) {
      var r = self.receipts.filter(function(x) { return x.id === self.selectedIds[i]; })[0];
      if (r) total += r.amount_minor;
    }
    return m('.screen', [
      m(TopBar, { title: 'New Cash Report' }),
      m('.screen-body', [
        self.isLoading ? m(SkeletonList, { count: 3 })
        : self.receipts.length === 0
          ? m(EmptyState, { title: 'No receipts available for reporting.', icon: 'banknotes' })
          : m('div', [
              m('div', { style: { display: 'flex', gap: '8px', marginBottom: '12px' } }, [
                m('wa-button', { appearance: 'outlined', size: 'small', onclick: function() { self.selectedIds = self.receipts.map(function(r) { return r.id; }); } }, 'Select All'),
                m('wa-button', { appearance: 'outlined', size: 'small', onclick: function() { self.selectedIds = []; } }, 'Deselect All'),
              ]),
              self.receipts.map(function(r) {
                var isSelected = self.selectedIds.indexOf(r.id) !== -1;
                return m('wa-card', { style: { marginBottom: '8px', padding: '12px' } }, [
                  m('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } }, [
                    m('wa-checkbox', { checked: isSelected, onchange: function() {
                      if (isSelected) self.selectedIds = self.selectedIds.filter(function(id) { return id !== r.id; });
                      else self.selectedIds.push(r.id);
                    } }),
                    m('div', { style: { flex: 1 } }, [
                      m('.row-title', r.receipt_no),
                      m('.row-subtitle', new Date(r.created_at).toLocaleDateString())
                    ]),
                    m('span', { style: { fontWeight: 600 } }, 'KES ' + (r.amount_minor / 100).toFixed(2))
                  ])
                ]);
              }),
              m('wa-divider'),
              m('div', { style: { display: 'flex', justifyContent: 'space-between', padding: '12px 0', fontWeight: 700 } }, [
                m('span', 'Total'),
                m('span', 'KES ' + (total / 100).toFixed(2))
              ]),
              m('wa-button', { appearance: 'filled', style: { width: '100%' }, disabled: self.selectedIds.length === 0, onclick: function() {
                var reportNo = 'RPT-' + Math.floor(Math.random() * 9000 + 1000);
                Router.replace('report-submitted', { reportNo: reportNo, total: total });
                m.redraw();
              } }, 'Submit Report')
            ])
      ])
    ]);
  }
};
