var CatalogProductEdit = {
  oninit: function(vnode) {
    this.mode = vnode.attrs.mode || 'edit';
    this.product = vnode.attrs.product;
    this.sku = this.product ? this.product.sku : '';
    this.vendorId = this.product ? this.product.vendor_id : '';
    this.size = this.product ? this.product.size : '';
    this.name = this.product ? this.product.name : '';
    this.status = this.product ? this.product.status : 'ACTIVE';
    this.priceMinor = this.product ? String(this.product.price_minor) : '';
    this.newPriceMinor = '';
    this.isSaving = false;
    this.error = null;
  },
  view: function(vnode) {
    var self = this;
    var isCreate = self.mode === 'create';
    var sizes = MockData.SIZES;
    var vendors = MockData.VENDORS;
    return m('.screen', [
      m(TopBar, { title: isCreate ? 'New Product' : 'Edit Product' }),
      m('.screen-body', [
        isCreate ? m('.form-group', [m('label', 'SKU *'), m('input', { value: self.sku, oninput: function(e) { self.sku = e.target.value; }, style: { width: '100%' } })])
          : m('.detail-row', [m('.detail-label', 'SKU (immutable)'), m('.detail-value', self.product.sku)]),

        isCreate ? m('.form-group', [m('label', 'Vendor *'), m('select', { value: self.vendorId, onchange: function(e) { self.vendorId = e.target.value; }, style: { width: '100%', padding: '10px', border: '1px solid #d1d5db', borderRadius: '8px' } }, [m('option',{value:''},'Select vendor')].concat(vendors.map(function(v){return m('option',{value:v.id},v.name);})))])
          : m('.detail-row', [m('.detail-label', 'Vendor (immutable)'), m('.detail-value', self.product.vendor)]),

        isCreate ? m('.form-group', [m('label', 'Size *'), m('select', { value: self.size, onchange: function(e) { self.size = e.target.value; }, style: { width: '100%', padding: '10px', border: '1px solid #d1d5db', borderRadius: '8px' } }, [m('option',{value:''},'Select size')].concat(sizes.map(function(s){return m('option',{value:s.code},s.code);})))])
          : m('.detail-row', [m('.detail-label', 'Size (immutable)'), m('.detail-value', self.product.size)]),

        m('.form-group', [m('label', 'Product Name *'), m('input', { value: self.name, oninput: function(e) { self.name = e.target.value; }, style: { width: '100%' } })]),

        !isCreate ? m('.form-group', [
          m('label', 'Status'),
          m('div', { style: { display: 'flex', gap: '8px' } }, [
            m('wa-button', { appearance: self.status === 'ACTIVE' ? 'filled' : 'outlined', size: 'small', onclick: function() { self.status = 'ACTIVE'; } }, 'Active'),
            m('wa-button', { appearance: self.status === 'INACTIVE' ? 'filled' : 'outlined', size: 'small', onclick: function() { self.status = 'INACTIVE'; } }, 'Inactive')
          ])
        ]) : null,

        isCreate
          ? m('.form-group', [m('label', 'Initial Price (minor units) *'), m('input', { type: 'number', value: self.priceMinor, oninput: function(e) { self.priceMinor = e.target.value; }, style: { width: '100%' } })])
          : m('.form-group', [
              m('label', 'Update Price (minor units, leave blank to keep)'),
              m('input', { type: 'number', value: self.newPriceMinor, oninput: function(e) { self.newPriceMinor = e.target.value; }, placeholder: 'Current: KES ' + (self.product.price_minor / 100).toFixed(2), style: { width: '100%' } })
            ]),

        self.error ? m('wa-alert', { variant: 'danger' }, self.error) : null,
        m('wa-button', { appearance: 'filled', style: { width: '100%', marginTop: '16px' }, disabled: !self.name || (isCreate && (!self.sku || !self.vendorId || !self.size || !self.priceMinor)) || self.isSaving, loading: self.isSaving, onclick: function() {
          self.isSaving = true;
          setTimeout(function() {
            self.isSaving = false;
            if (isCreate) {
              var newP = {
                id: 'PRD-NEW', sku: self.sku, name: self.name, vendor: 'New',
                vendor_id: self.vendorId, size: self.size, price_minor: parseInt(self.priceMinor),
                status: 'ACTIVE'
              };
              MockData.PRODUCTS.push(newP);
            } else {
              self.product.name = self.name;
              self.product.status = self.status;
              if (self.newPriceMinor) self.product.price_minor = parseInt(self.newPriceMinor);
            }
            Router.pop();
            m.redraw();
          }, 500);
        } }, isCreate ? 'Create Product' : 'Save')
      ])
    ]);
  }
};
