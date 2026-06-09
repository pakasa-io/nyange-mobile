var ReportSubmitted = {
  view: function(vnode) {
    var reportNo = vnode.attrs.reportNo || 'RPT-0000';
    var total = vnode.attrs.total || 0;
    return m('.screen', [
      m(TopBar, { hideBack: true }),
      m('.screen-body', { style: { textAlign: 'center' } }, [
        m('wa-icon', { name: 'check-circle', style: { fontSize: '64px', color: '#059669', marginTop: '32px' } }),
        m('h2', 'Report Submitted!'),
        m('p', { style: { color: '#666' } }, 'Awaiting supervisor acceptance.'),
        m('wa-card', { style: { margin: '16px', padding: '16px', textAlign: 'left' } }, [
          m('.detail-row', [m('.detail-label', 'Report #'), m('.detail-value', reportNo)]),
          m('.detail-row', [m('.detail-label', 'Reported Total'), m('.detail-value', { style: { fontWeight: 700 } }, 'KES ' + (total / 100).toFixed(2))]),
        ]),
        m('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px', padding: '0 16px' } }, [
          m('wa-button', { appearance: 'filled', style: { width: '100%' }, onclick: function() { Router.push('cash-reports'); } }, 'View My Reports'),
          m('wa-button', { appearance: 'outlined', style: { width: '100%' }, onclick: function() { Router.resetTo('home'); } }, 'Back to Home')
        ])
      ])
    ]);
  }
};
