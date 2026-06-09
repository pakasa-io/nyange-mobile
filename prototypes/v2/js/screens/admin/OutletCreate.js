var AdminOutletCreate = {
  oninit: function() {
    this.code = '';
    this.name = '';
    this.phone = '';
    this.addr = '';
    this.city = '';
    this.region = '';
    this.country = 'KE';
    this.isLoading = false;
    this.error = null;
  },
  view: function() {
    var self = this;
    return m('.screen', [
      m(TopBar, { title: 'New Outlet' }),
      m('.screen-body', [
        m('wa-alert', { variant: 'info' }, 'New outlets are created in DRAFT status. Activate them to enable operations.'),
        m('.form-group', [m('label', 'Outlet Code *'), m('input', { value: self.code, oninput: function(e) { self.code = e.target.value.toUpperCase(); }, placeholder: 'e.g. NAIROBI-01', style: { width: '100%' } })]),
        m('.form-group', [m('label', 'Outlet Name *'), m('input', { value: self.name, oninput: function(e) { self.name = e.target.value; }, style: { width: '100%' } })]),
        m('.form-group', [m('label', 'Phone'), m('input', { value: self.phone, oninput: function(e) { self.phone = e.target.value; }, style: { width: '100%' } })]),
        m('.form-group', [m('label', 'Address'), m('input', { value: self.addr, oninput: function(e) { self.addr = e.target.value; }, style: { width: '100%' } })]),
        m('.form-group', [m('label', 'City'), m('input', { value: self.city, oninput: function(e) { self.city = e.target.value; }, style: { width: '100%' } })]),
        m('.form-group', [m('label', 'Region'), m('input', { value: self.region, oninput: function(e) { self.region = e.target.value; }, style: { width: '100%' } })]),
        m('.form-group', [m('label', 'Country Code'), m('input', { value: self.country, maxlength: '2', oninput: function(e) { self.country = e.target.value.toUpperCase(); }, style: { width: '60px' } })]),
        self.error ? m('wa-alert', { variant: 'danger' }, self.error) : null,
        m('wa-button', { appearance: 'filled', style: { width: '100%', marginTop: '16px' }, disabled: !self.code || !self.name || self.isLoading, loading: self.isLoading, onclick: function() {
          self.isLoading = true;
          setTimeout(function() {
            self.isLoading = false;
            var newOutlet = {
              id: 'OUTLET-NEW', code: self.code, name: self.name, status: 'DRAFT',
              phone: self.phone, address: self.addr, city: self.city, region: self.region
            };
            MockData.OUTLETS.push(newOutlet);
            Router.replace('admin-outlet-detail', { outlet: newOutlet });
            m.redraw();
          }, 500);
        } }, 'Create Outlet')
      ])
    ]);
  }
};
