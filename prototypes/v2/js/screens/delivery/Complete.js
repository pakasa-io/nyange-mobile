var DeliveryComplete = {
  oninit: function(vnode) {
    this.task = vnode.attrs.task;
    this.acknowledgedCash = false;
    this.isLoading = false;
  },
  view: function(vnode) {
    var self = this;
    var t = self.task;
    if (!t) return m('.screen', [m(TopBar, { title: 'Complete' }), m('.screen-body', [m('p', 'Task not found.')])]);
    return m('.screen', [
      m(TopBar, { title: 'Complete Delivery' }),
      m('.screen-body', [
        m('.detail-section', [
          m('h3', 'Cash on Delivery'),
          m('.detail-row', [m('.detail-label', 'Amount to Collect'), m('.detail-value', { style: { fontWeight: 700 } }, 'KES ' + (t.cash_to_collect_minor / 100).toFixed(2))]),
          m('p', { style: { fontSize: '13px', color: '#666' } }, 'This amount is fixed. Enter exactly this amount from the customer.'),
        ]),
        m('.detail-section', [
          m('h3', 'Return Empty Cylinders'),
          m('p', { style: { fontSize: '13px', color: '#666' } }, 'For each cylinder delivered, select the vendor of the empty cylinder the customer is returning.'),
          (t.items || []).map(function(i) {
            return m('wa-card', { style: { marginBottom: '8px', padding: '12px' } }, [
              m('div', { style: { marginBottom: '8px' } }, m('strong', 'Issued (Full): ' + i.name + ' (' + i.size + ' × ' + i.qty + ')')),
              m('select', { style: { width: '100%', padding: '8px', border: '1px solid #ddd', borderRadius: '6px', fontSize: '14px' } }, [
                m('option', { value: '' }, 'Select returned vendor'),
                MockData.VENDORS.filter(function(v) { return v.status === 'ACTIVE'; }).map(function(v) {
                  return m('option', { value: v.id }, v.name);
                })
              ])
            ]);
          })
        ]),
        m('div', { style: { display: 'flex', alignItems: 'flex-start', gap: '8px', marginTop: '16px', marginBottom: '16px' } }, [
          m('wa-checkbox', { checked: self.acknowledgedCash, onchange: function(e) { self.acknowledgedCash = e.target.checked; } }),
          m('span', { style: { fontSize: '14px' } }, 'I confirm I collected KES ' + (t.cash_to_collect_minor / 100).toFixed(2) + ' in cash from the customer.')
        ]),
        m('wa-button', { appearance: 'filled', style: { width: '100%' }, disabled: !self.acknowledgedCash || self.isLoading, loading: self.isLoading, onclick: function() {
          self.isLoading = true;
          setTimeout(function() {
            self.isLoading = false;
            t.status = 'DELIVERED';
            Router.pop();
            m.redraw();
          }, 500);
        } }, 'Confirm Delivery Complete')
      ])
    ]);
  }
};
