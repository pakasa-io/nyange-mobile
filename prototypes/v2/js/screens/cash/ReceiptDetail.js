var ReceiptDetail = {
  oninit: function(vnode) {
    this.receipt = vnode.attrs.receipt;
  },
  view: function(vnode) {
    var r = this.receipt;
    if (!r) return m('.screen', [m(TopBar, { title: 'Receipt' }), m('.screen-body', [m('p', 'Not found.')])]);
    return m('.screen', [
      m(TopBar, { title: 'Receipt' }),
      m('.screen-body', [
        m('h2', r.receipt_no),
        m('.detail-row', [m('.detail-label', 'Amount'), m('.detail-value', { style: { fontWeight: 700 } }, 'KES ' + (r.amount_minor / 100).toFixed(2))]),
        m('.detail-row', [m('.detail-label', 'Source'), m('.detail-value', r.source_type)]),
        m('.detail-row', [m('.detail-label', 'Status'), m('.detail-value', m(StatusBadge, { status: r.status }))]),
        m('.detail-row', [m('.detail-label', 'Date'), m('.detail-value', new Date(r.created_at).toLocaleDateString())]),
      ])
    ]);
  }
};
