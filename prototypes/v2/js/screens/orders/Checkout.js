var Checkout = {
  oninit: function() {
    this.name = '';
    this.phone = '+254';
    this.addr1 = '';
    this.addr2 = '';
    this.locality = '';
    this.city = '';
    this.country = 'KE';
    this.instructions = '';
    this.note = '';
    this.error = null;
    this.isLoading = false;
    this.submitted = false;
  },
  isValid: function() {
    return this.name && this.phone && this.phone.length >= 7 && this.addr1 && this.locality && this.city && this.country;
  },
  view: function() {
    var self = this;
    var items = Store.cart;
    var total = Store.cartTotal();
    return m('.screen', [
      m(TopBar, { title: 'Delivery Details' }),
      m('.screen-body', [
        m('h3', { style: { marginTop: 0 } }, 'Order Summary'),
        items.map(function(item) {
          return m('.card-row', [
            m('.row-content', [m('.row-title', item.product_name), m('.row-subtitle', item.vendor_name + ' · ' + item.size_code + ' × ' + item.quantity)]),
            m('.row-end', [m('span', { style: { fontWeight: 600 } }, 'KES ' + ((item.unit_price_minor * item.quantity) / 100).toFixed(2))])
          ]);
        }),
        m('wa-divider'),
        m('div', { style: { display: 'flex', justifyContent: 'space-between', padding: '8px 0', fontWeight: 700 } }, [
          m('span', 'Total (estimated)'),
          m('span', 'KES ' + (total / 100).toFixed(2))
        ]),
        m('p', { style: { fontSize: '13px', color: '#666' } }, 'Payment: Cash on Delivery'),

        m('h3', 'Delivery Address'),
        m('.form-group', [m('label', 'Recipient Name *'), m('input', { value: self.name, oninput: function(e) { self.name = e.target.value; }, placeholder: 'Full name' })]),
        m('.form-group', [m('label', 'Recipient Phone *'), m('input', { value: self.phone, oninput: function(e) { self.phone = e.target.value; }, placeholder: '+254 700 000000' })]),
        m('.form-group', [m('label', 'Address Line 1 *'), m('input', { value: self.addr1, oninput: function(e) { self.addr1 = e.target.value; }, placeholder: 'Street, building, floor' })]),
        m('.form-group', [m('label', 'Address Line 2'), m('input', { value: self.addr2, oninput: function(e) { self.addr2 = e.target.value; }, placeholder: 'Optional' })]),
        m('.form-group', [m('label', 'Locality / Neighborhood *'), m('input', { value: self.locality, oninput: function(e) { self.locality = e.target.value; }, placeholder: 'e.g. Westlands' })]),
        m('.form-group', [m('label', 'City *'), m('input', { value: self.city, oninput: function(e) { self.city = e.target.value; }, placeholder: 'e.g. Nairobi' })]),
        m('.form-group', [m('label', 'Country Code *'), m('input', { value: self.country, maxlength: '2', oninput: function(e) { self.country = e.target.value.toUpperCase(); }, style: { width: '60px' } })]),
        m('.form-group', [m('label', 'Delivery Instructions'), m('textarea', { value: self.instructions, oninput: function(e) { self.instructions = e.target.value; }, placeholder: 'Gate code, landmark, etc.' })]),
        m('.form-group', [m('label', 'Note to Outlet'), m('textarea', { value: self.note, oninput: function(e) { self.note = e.target.value; }, placeholder: 'Optional' })]),

        self.error ? m('wa-alert', { variant: 'danger' }, self.error) : null,

        m('wa-button', { appearance: 'filled', style: { width: '100%', marginTop: '16px' }, disabled: !self.isValid() || self.isLoading, loading: self.isLoading, onclick: function() {
          if (!self.isValid()) { self.submitted = true; self.error = 'Please fill in all required fields.'; return; }
          self.isLoading = true;
          self.error = null;
          setTimeout(function() {
            self.isLoading = false;
            var orderNo = 'NYG-' + Math.floor(Math.random() * 9000 + 1000);
            Store.clearCart();
            Router.replace('order-confirmation', { orderNo: orderNo, total: total });
            m.redraw();
          }, 600);
        } }, 'Place Order')
      ])
    ]);
  }
};
