var CatalogProducts = {
  oninit: function() {
    this.isLoading = true;
    this.products = [];
    this.statusFilter = null;
    var self = this;
    setTimeout(function() {
      self.products = MockData.PRODUCTS.slice();
      self.isLoading = false;
      m.redraw();
    }, 400);
  },
  view: function() {
    var self = this;
    var filtered = self.products;
    if (self.statusFilter) filtered = filtered.filter(function(p) { return p.status === self.statusFilter; });
    return m('.screen', [
      m(TopBar, { title: 'Products' }),
      m('.screen-body', { style: { position: 'relative' } }, [
        m('div', { style: { display: 'flex', gap: '8px', padding: '8px 0' } }, [
          m('wa-button', { appearance: !self.statusFilter ? 'filled' : 'outlined', size: 'small', onclick: function() { self.statusFilter = null; } }, 'All'),
          m('wa-button', { appearance: self.statusFilter === 'ACTIVE' ? 'filled' : 'outlined', size: 'small', onclick: function() { self.statusFilter = 'ACTIVE'; } }, 'Active'),
          m('wa-button', { appearance: self.statusFilter === 'INACTIVE' ? 'filled' : 'outlined', size: 'small', onclick: function() { self.statusFilter = 'INACTIVE'; } }, 'Inactive'),
        ]),
        self.isLoading ? m(SkeletonList, { count: 5 })
        : filtered.length === 0
          ? m(EmptyState, { title: 'No products found.', icon: 'basket' })
          : m('div', filtered.map(function(p) {
              return m('.card-row', { onclick: function() { Router.push('admin-catalog-product-edit', { product: p }); } }, [
                m('.row-content', [
                  m('.row-title', p.name),
                  m('.row-subtitle', p.sku + ' · ' + p.vendor + ' · ' + p.size + ' · KES ' + (p.price_minor / 100).toFixed(2))
                ]),
                m('.row-end', [m(StatusBadge, { status: p.status })])
              ]);
            }))
      ]),
      m('wa-button', { appearance: 'filled', style: { position: 'absolute', bottom: '16px', right: '16px', borderRadius: '50%', width: '48px', height: '48px', minWidth: '48px', padding: 0, fontSize: '24px', zIndex: 10 }, onclick: function() { Router.push('admin-catalog-product-edit', { mode: 'create' }); } }, '+')
    ]);
  }
};
