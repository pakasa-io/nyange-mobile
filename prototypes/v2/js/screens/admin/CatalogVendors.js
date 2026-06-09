var CatalogVendors = {
  oninit: function() {
    this.isLoading = true;
    this.vendors = [];
    var self = this;
    setTimeout(function() {
      self.vendors = MockData.VENDORS.slice();
      self.isLoading = false;
      m.redraw();
    }, 400);
  },
  view: function() {
    var self = this;
    return m('.screen', [
      m(TopBar, { title: 'Vendors' }),
      m('.screen-body', { style: { position: 'relative' } }, [
        self.isLoading ? m(SkeletonList, { count: 5 })
        : self.vendors.length === 0
          ? m(EmptyState, { title: 'No vendors found.', icon: 'tag' })
          : m('div', self.vendors.map(function(v) {
              return m('.card-row', { onclick: function() { Router.push('admin-catalog-vendor-edit', { vendor: v }); } }, [
                m('.row-content', [m('.row-title', v.name), m('.row-subtitle', v.contact_email || '')]),
                m('.row-end', [m(StatusBadge, { status: v.status })])
              ]);
            }))
      ]),
      m('wa-button', { appearance: 'filled', style: { position: 'absolute', bottom: '16px', right: '16px', borderRadius: '50%', width: '48px', height: '48px', minWidth: '48px', padding: 0, fontSize: '24px', zIndex: 10 }, onclick: function() { Router.push('admin-catalog-vendor-edit', { mode: 'create' }); } }, '+')
    ]);
  }
};
