var CatalogVendorEdit = {
  oninit: function(vnode) {
    this.mode = vnode.attrs.mode || 'edit';
    this.vendor = vnode.attrs.vendor;
    this.name = this.vendor ? this.vendor.name : '';
    this.status = this.vendor ? this.vendor.status : 'ACTIVE';
    this.isSaving = false;
    this.error = null;
  },
  view: function(vnode) {
    var self = this;
    var isCreate = self.mode === 'create';
    return m('.screen', [
      m(TopBar, { title: isCreate ? 'New Vendor' : 'Edit Vendor' }),
      m('.screen-body', [
        m('.form-group', [m('label', 'Vendor Name *'), m('input', { value: self.name, oninput: function(e) { self.name = e.target.value; }, style: { width: '100%' } })]),
        !isCreate ? m('.form-group', [
          m('label', 'Status'),
          m('div', { style: { display: 'flex', gap: '8px' } }, [
            m('wa-button', { appearance: self.status === 'ACTIVE' ? 'filled' : 'outlined', size: 'small', onclick: function() { self.status = 'ACTIVE'; } }, 'Active'),
            m('wa-button', { appearance: self.status === 'INACTIVE' ? 'filled' : 'outlined', size: 'small', onclick: function() { self.status = 'INACTIVE'; } }, 'Inactive'),
          ])
        ]) : null,
        self.error ? m('wa-alert', { variant: 'danger' }, self.error) : null,
        m('wa-button', { appearance: 'filled', style: { width: '100%', marginTop: '16px' }, disabled: !self.name || self.isSaving, loading: self.isSaving, onclick: function() {
          self.isSaving = true;
          setTimeout(function() {
            self.isSaving = false;
            if (isCreate) {
              var newV = { id: 'VND-NEW', name: self.name, status: 'ACTIVE', contact_email: '' };
              MockData.VENDORS.push(newV);
            } else {
              self.vendor.name = self.name;
              self.vendor.status = self.status;
            }
            Router.pop();
            m.redraw();
          }, 500);
        } }, isCreate ? 'Create Vendor' : 'Save')
      ])
    ]);
  }
};
