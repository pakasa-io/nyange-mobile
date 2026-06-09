var StockAdjustment = {
  oninit: function(vnode) {
    this.prefill = vnode.attrs.lot;
    this.size = this.prefill ? this.prefill.size : '';
    this.vendor = this.prefill ? this.prefill.vendor_id : '';
    this.condition = this.prefill ? this.prefill.condition : 'FULL';
    this.delta = 0;
    this.reason = '';
    this.note = '';
    this.isLoading = false;
    this.error = null;
  },
  view: function(vnode) {
    var self = this;
    var sizes = ['6KG', '12KG', '13KG', '20KG'];
    var reasons = [
      { value: 'OPENING_BALANCE', label: 'Opening Balance' },
      { value: 'RESTOCK', label: 'Restock' },
      { value: 'CORRECTION', label: 'Correction' },
      { value: 'DAMAGE_LOSS', label: 'Damage / Loss' },
      { value: 'FOUND', label: 'Found' },
    ];
    var vendors = MockData.VENDORS.filter(function(v) { return v.status === 'ACTIVE'; });
    var currentLot = null;
    if (self.size && self.vendor) {
      currentLot = MockData.INVENTORY.filter(function(l) { return l.size === self.size && l.vendor_id === self.vendor && l.condition === self.condition; })[0];
    }

    return m('.screen', [
      m(TopBar, { title: 'Adjust Stock' }),
      m('.screen-body', [
        m('.form-group', [m('label', 'Size Category'), m('select', { value: self.size, onchange: function(e) { self.size = e.target.value; }, style: { width: '100%', padding: '10px', border: '1px solid #d1d5db', borderRadius: '8px', fontSize: '15px' } }, [m('option', { value: '' }, 'Select size')].concat(sizes.map(function(s) { return m('option', { value: s }, s); })))]),
        m('.form-group', [m('label', 'Vendor'), m('select', { value: self.vendor, onchange: function(e) { self.vendor = e.target.value; }, style: { width: '100%', padding: '10px', border: '1px solid #d1d5db', borderRadius: '8px', fontSize: '15px' } }, [m('option', { value: '' }, 'Select vendor')].concat(vendors.map(function(v) { return m('option', { value: v.id }, v.name); })))]),
        m('.form-group', [
          m('label', 'Condition'),
          m('div', { style: { display: 'flex', gap: '8px' } }, [
            m('wa-button', { appearance: self.condition === 'FULL' ? 'filled' : 'outlined', size: 'small', onclick: function() { self.condition = 'FULL'; } }, 'Full'),
            m('wa-button', { appearance: self.condition === 'EMPTY' ? 'filled' : 'outlined', size: 'small', onclick: function() { self.condition = 'EMPTY'; } }, 'Empty'),
          ])
        ]),
        currentLot ? m('wa-alert', { variant: 'info' }, 'Current: ' + currentLot.quantity_on_hand + ' on hand, ' + currentLot.quantity_available + ' available') : null,
        m('.form-group', [m('label', 'Quantity Adjustment (positive to add, negative to subtract)'), m('input', { type: 'number', value: String(self.delta), oninput: function(e) { self.delta = parseInt(e.target.value) || 0; }, style: { width: '100%' } })]),
        m('.form-group', [m('label', 'Reason'), m('select', { value: self.reason, onchange: function(e) { self.reason = e.target.value; }, style: { width: '100%', padding: '10px', border: '1px solid #d1d5db', borderRadius: '8px', fontSize: '15px' } }, [m('option', { value: '' }, 'Select reason')].concat(reasons.map(function(r) { return m('option', { value: r.value }, r.label); })))]),
        m('.form-group', [m('label', 'Note (optional)'), m('textarea', { value: self.note, oninput: function(e) { self.note = e.target.value; }, placeholder: 'Reason for adjustment' })]),
        self.error ? m('wa-alert', { variant: 'danger' }, self.error) : null,
        m('wa-button', { appearance: 'filled', style: { width: '100%', marginTop: '16px' }, disabled: !self.size || !self.vendor || !self.reason || self.delta === 0 || self.isLoading, loading: self.isLoading, onclick: function() {
          self.isLoading = true;
          setTimeout(function() {
            self.isLoading = false;
            Router.pop();
            m.redraw();
          }, 500);
        } }, 'Apply Adjustment')
      ])
    ]);
  }
};
