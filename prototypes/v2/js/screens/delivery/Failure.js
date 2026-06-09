var DeliveryFailure = {
  oninit: function(vnode) {
    this.task = vnode.attrs.task;
    this.reason = '';
    this.note = '';
    this.isLoading = false;
  },
  view: function(vnode) {
    var self = this;
    var t = self.task;
    if (!t) return m('.screen', [m(TopBar, { title: 'Failure' }), m('.screen-body', [m('p', 'Task not found.')])]);
    var reasons = [
      { value: 'customer_unavailable', label: 'Customer unavailable' },
      { value: 'customer_refused', label: 'Customer refused delivery' },
      { value: 'address_inaccessible', label: 'Address inaccessible' },
      { value: 'safety_risk', label: 'Safety risk' },
      { value: 'vehicle_issue', label: 'Vehicle or agent issue' },
      { value: 'other', label: 'Other operational issue' },
    ];
    return m('.screen', [
      m(TopBar, { title: 'Report Failure' }),
      m('.screen-body', [
        m('h2', 'Report Delivery as Failed'),
        m('.form-group', [
          m('label', 'Reason'),
          m('select', { value: self.reason, onchange: function(e) { self.reason = e.target.value; }, style: { width: '100%', padding: '10px', border: '1px solid #d1d5db', borderRadius: '8px', fontSize: '15px' } }, [
            m('option', { value: '' }, 'Select a reason'),
            reasons.map(function(r) { return m('option', { value: r.value }, r.label); })
          ])
        ]),
        m('.form-group', [
          m('label', 'Note (optional)'),
          m('textarea', { value: self.note, oninput: function(e) { self.note = e.target.value; }, placeholder: 'Additional details' })
        ]),
        m('wa-button', { appearance: 'filled', style: { width: '100%', marginTop: '16px', '--wa-color-primary-600': '#dc2626' }, disabled: !self.reason || self.isLoading, loading: self.isLoading, onclick: function() {
          self.isLoading = true;
          setTimeout(function() {
            self.isLoading = false;
            t.status = 'FAILED';
            Router.pop();
            m.redraw();
          }, 500);
        } }, 'Report Failure')
      ])
    ]);
  }
};
