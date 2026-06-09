var AdminOutletEdit = {
  oninit: function(vnode) {
    var o = vnode.attrs.outlet;
    this.outlet = o;
    this.name = o.name;
    this.phone = o.phone || '';
    this.addr = o.address || '';
    this.city = o.city || '';
    this.region = o.region || '';
    this.isSaving = false;
    this.error = null;
  },
  view: function(vnode) {
    var self = this;
    return m('.screen', [
      m(TopBar, { title: 'Edit Outlet' }),
      m('.screen-body', [
        m('.detail-row', [m('.detail-label', 'Outlet Code (immutable)'), m('.detail-value', self.outlet.code)]),
        m('.form-group', [m('label', 'Outlet Name *'), m('input', { value: self.name, oninput: function(e) { self.name = e.target.value; }, style: { width: '100%' } })]),
        m('.form-group', [m('label', 'Phone'), m('input', { value: self.phone, oninput: function(e) { self.phone = e.target.value; }, style: { width: '100%' } })]),
        m('.form-group', [m('label', 'Address'), m('input', { value: self.addr, oninput: function(e) { self.addr = e.target.value; }, style: { width: '100%' } })]),
        m('.form-group', [m('label', 'City'), m('input', { value: self.city, oninput: function(e) { self.city = e.target.value; }, style: { width: '100%' } })]),
        m('.form-group', [m('label', 'Region'), m('input', { value: self.region, oninput: function(e) { self.region = e.target.value; }, style: { width: '100%' } })]),
        self.error ? m('wa-alert', { variant: 'danger' }, self.error) : null,
        m('wa-button', { appearance: 'filled', style: { width: '100%', marginTop: '16px' }, disabled: !self.name || self.isSaving, loading: self.isSaving, onclick: function() {
          self.isSaving = true;
          setTimeout(function() {
            self.isSaving = false;
            self.outlet.name = self.name;
            self.outlet.phone = self.phone;
            self.outlet.address = self.addr;
            self.outlet.city = self.city;
            self.outlet.region = self.region;
            Router.pop();
            m.redraw();
          }, 500);
        } }, 'Save Changes')
      ])
    ]);
  }
};
