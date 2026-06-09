var CashReportsList = {
  oninit: function() {
    this.isLoading = true;
    this.reports = [];
    var self = this;
    setTimeout(function() {
      self.reports = MockData.CASH_REPORTS.slice();
      self.isLoading = false;
      m.redraw();
    }, 400);
  },
  view: function() {
    var self = this;
    return m('.screen', [
      m(TopBar, { title: 'Cash Reports' }),
      m('.screen-body', { style: { position: 'relative' } }, [
        self.isLoading ? m(SkeletonList, { count: 2 })
        : self.reports.length === 0
          ? m(EmptyState, { title: 'No reports yet.', icon: 'clipboard' })
          : m('div', self.reports.map(function(r) {
              return m('.card-row', { onclick: function() {
                if (Store.has('cash.report.accept')) Router.push('report-accept', { report: r });
              } }, [
                m('.row-content', [
                  m('.row-title', r.report_no),
                  m('.row-subtitle', r.agent_name + ' · ' + new Date(r.created_at).toLocaleDateString())
                ]),
                m('.row-end', [
                  m('span', { style: { fontWeight: 600 } }, 'KES ' + (r.reported_total_minor / 100).toFixed(2)),
                  m(StatusBadge, { status: r.status })
                ])
              ]);
            })),
        Store.has('cash.report.submit') ? m('wa-button', { appearance: 'filled', style: { position: 'absolute', bottom: '16px', right: '16px', borderRadius: '50%', width: '48px', height: '48px', minWidth: '48px', padding: 0, fontSize: '24px' }, onclick: function() { Router.push('report-new'); } }, '+') : null
      ])
    ]);
  }
};
