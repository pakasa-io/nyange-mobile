var WalkIn = {
  oninit: function() {
    this.lines = [];
    this.cashReceived = '';
    this.isLoading = false;
    this.error = null;
  },
  total: function() {
    var t = 0;
    for (var i = 0; i < this.lines.length; i++) {
      t += this.lines[i].unit_price_minor * this.lines[i].quantity;
    }
    return t;
  },
  addProduct: function(p) {
    for (var i = 0; i < this.lines.length; i++) {
      if (this.lines[i].product_id === p.id) { this.lines[i].quantity++; return; }
    }
    this.lines.push({
      product_id: p.id, product_name: p.name, vendor_name: p.vendor, size_code: p.size,
      unit_price_minor: p.price_minor, currency: 'KES', quantity: 1,
      returned_vendor_id: '', returned_quantity: 1
    });
  },
  view: function(vnode) {
    var self = this;
    var total = self.total();
    var totalDisplay = 'KES ' + (total / 100).toFixed(2);
    var cashMatch = parseInt(self.cashReceived) === total;
    return m('.screen', [
      m(TopBar, { title: 'New Walk-In Sale' }),
      m('.screen-body', [
        m('.detail-section', [
          m('h3', 'Items'),
          self.lines.map(function(line) {
            return m('wa-card', { style: { marginBottom: '8px', padding: '12px' } }, [
              m('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, [
                m('div', [m('.row-title', line.product_name), m('.row-subtitle', line.vendor_name + ' · ' + line.size_code)]),
                m('wa-button', { appearance: 'plain', size: 'small', style: { color: '#dc2626' }, onclick: function() { self.lines = self.lines.filter(function(l) { return l.product_id !== line.product_id; }); } }, 'Remove')
              ]),
              m('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', marginTop: '8px' } }, [
                m('span', 'Qty:'),
                m('wa-button', { appearance: 'outlined', size: 'small', onclick: function() { if (line.quantity > 1) line.quantity--; else self.lines = self.lines.filter(function(l) { return l.product_id !== line.product_id; }); } }, '-'),
                m('span', { style: { fontWeight: 600 } }, String(line.quantity)),
                m('wa-button', { appearance: 'outlined', size: 'small', onclick: function() { line.quantity++; } }, '+'),
                m('span', { style: { marginLeft: 'auto', fontWeight: 600 } }, 'KES ' + ((line.unit_price_minor * line.quantity) / 100).toFixed(2))
              ])
            ]);
          }),
          m('wa-button', { appearance: 'outlined', style: { width: '100%', marginTop: '8px' }, onclick: function() {
            Router.push('walkin-product-select');
          } }, 'Add Product')
        ]),
        self.lines.length > 0 ? m('.detail-section', [
          m('h3', 'Returned Empty Cylinders'),
          self.lines.map(function(line) {
            return m('div', { style: { marginBottom: '8px' } }, [
              m('span', { style: { fontSize: '13px' } }, line.product_name + ' × ' + line.quantity + ' (Full)'),
              m('select', { style: { width: '100%', marginTop: '4px', padding: '8px', border: '1px solid #ddd', borderRadius: '6px' }, value: line.returned_vendor_id, onchange: function(e) { line.returned_vendor_id = e.target.value; } }, [
                m('option', { value: '' }, 'Select returned vendor'),
                MockData.VENDORS.filter(function(v) { return v.status === 'ACTIVE'; }).map(function(v) { return m('option', { value: v.id }, v.name); })
              ])
            ]);
          })
        ]) : null,
        self.lines.length > 0 ? m('.detail-section', [
          m('h3', 'Cash Payment'),
          m('.detail-row', [m('.detail-label', 'Total'), m('.detail-value', { style: { fontWeight: 700 } }, totalDisplay)]),
          m('.form-group', [
            m('label', 'Cash Received (minor units)'),
            m('input', { type: 'number', value: self.cashReceived, oninput: function(e) { self.cashReceived = e.target.value; }, placeholder: 'Must equal total: ' + totalDisplay, style: { width: '100%' } })
          ]),
          self.cashReceived && !cashMatch ? m('wa-alert', { variant: 'warning' }, 'Cash received must equal the total amount.') : null
        ]) : null,
        m('wa-button', { appearance: 'filled', style: { width: '100%', marginTop: '16px' }, disabled: self.lines.length === 0 || !cashMatch || self.isLoading, loading: self.isLoading, onclick: function() {
          self.isLoading = true;
          setTimeout(function() {
            self.isLoading = false;
            var saleNo = 'WIS-' + Math.floor(Math.random() * 9000 + 1000);
            Router.replace('walkin-confirmation', { saleNo: saleNo, total: total, cash: parseInt(self.cashReceived) });
            m.redraw();
          }, 500);
        } }, 'Record Sale')
      ])
    ]);
  }
};
