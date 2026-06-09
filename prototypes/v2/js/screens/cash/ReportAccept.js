var ReportAccept = {
  oninit: function(vnode) {
    this.report = vnode.attrs.report;
    this.countedCash = '';
    this.isLoading = false;
  },
  view: function(vnode) {
    var self = this;
    var r = self.report;
    if (!r) return m('.screen', [m(TopBar, { title: 'Report' }), m('.screen-body', [m('p', 'Not found.')])]);
    var variance = (parseInt(self.countedCash) || 0) - r.reported_total_minor;
    var hasVariance = variance !== 0 && self.countedCash !== '';
    var isAccepted = r.status === 'ACCEPTED';
    return m('.screen', [
      m(TopBar, { title: 'Accept Report' }),
      m('.screen-body', [
        m('h2', r.report_no),
        m('.detail-row', [m('.detail-label', 'Agent'), m('.detail-value', r.agent_name)]),
        m('.detail-row', [m('.detail-label', 'Reported Total'), m('.detail-value', { style: { fontWeight: 700 } }, 'KES ' + (r.reported_total_minor / 100).toFixed(2))]),
        m('.detail-row', [m('.detail-label', 'Date'), m('.detail-value', new Date(r.created_at).toLocaleDateString())]),
        m('.detail-row', [m('.detail-label', 'Status'), m('.detail-value', m(StatusBadge, { status: r.status }))]),
        isAccepted
          ? m('wa-alert', { variant: 'success' }, 'This report has already been accepted.')
          : m('div', [
              m('.form-group', [m('label', 'Counted Cash (minor units)'), m('input', { type: 'number', value: self.countedCash, oninput: function(e) { self.countedCash = e.target.value; }, placeholder: 'Enter physical cash count', style: { width: '100%' } })]),
              hasVariance ? m('wa-alert', { variant: variance > 0 ? 'warning' : 'danger' }, (variance > 0 ? 'Cash Over: +' : 'Cash Short: ') + 'KES ' + (variance / 100).toFixed(2)) : null,
              m('wa-button', { appearance: 'filled', style: { width: '100%', marginTop: '16px' }, disabled: !self.countedCash || self.isLoading, loading: self.isLoading, onclick: function() {
                self.isLoading = true;
                setTimeout(function() {
                  self.isLoading = false;
                  r.status = 'ACCEPTED';
                  Router.pop();
                  m.redraw();
                }, 500);
              } }, 'Accept Report')
            ])
      ])
    ]);
  }
};
