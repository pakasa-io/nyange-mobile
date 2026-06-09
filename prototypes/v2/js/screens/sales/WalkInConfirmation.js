var WalkInConfirmation = {
  view: function(vnode) {
    var saleNo = vnode.attrs.saleNo || 'WIS-0000';
    var total = vnode.attrs.total || 0;
    var cash = vnode.attrs.cash || 0;
    return m('.screen', [
      m(TopBar, { hideBack: true }),
      m('.screen-body', { style: { textAlign: 'center' } }, [
        m('wa-icon', { name: 'check-circle', style: { fontSize: '64px', color: '#059669', marginTop: '32px' } }),
        m('h2', 'Sale Recorded!'),
        m('wa-card', { style: { margin: '16px', padding: '16px', textAlign: 'left' } }, [
          m('.detail-row', [m('.detail-label', 'Sale #'), m('.detail-value', saleNo)]),
          m('.detail-row', [m('.detail-label', 'Total'), m('.detail-value', { style: { fontWeight: 700 } }, 'KES ' + (total / 100).toFixed(2))]),
          m('.detail-row', [m('.detail-label', 'Cash Received'), m('.detail-value', 'KES ' + (cash / 100).toFixed(2))]),
        ]),
        m('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px', padding: '0 16px' } }, [
          m('wa-button', { appearance: 'filled', style: { width: '100%' }, onclick: function() { Router.push('walkin-history'); } }, 'View Sale History'),
          m('wa-button', { appearance: 'outlined', style: { width: '100%' }, onclick: function() { Router.resetTo('home'); } }, 'Back to Home')
        ])
      ])
    ]);
  }
};
