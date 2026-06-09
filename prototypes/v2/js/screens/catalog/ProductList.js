var ProductList = {
  oninit: function() {
    this.products = [];
    this.sizeFilter = null;
    this.isLoading = true;
    var self = this;
    setTimeout(function() {
      self.products = MockData.PRODUCTS.filter(function(p) { return p.status === 'ACTIVE'; });
      self.isLoading = false;
      m.redraw();
    }, 400);
  },
  filterProducts: function() {
    var self = this;
    var all = MockData.PRODUCTS.filter(function(p) { return p.status === 'ACTIVE'; });
    if (self.sizeFilter) {
      return all.filter(function(p) { return p.size === self.sizeFilter; });
    }
    return all;
  },
  view: function() {
    var self = this;
    var filtered = self.filterProducts();
    return m('.screen', [
      m(TopBar, { title: 'Products' }),
      m('.screen-body', [
        m('div', { style: { display: 'flex', gap: '8px', padding: '8px 0', overflowX: 'auto' } }, [
          m('wa-button', { appearance: !self.sizeFilter ? 'filled' : 'outlined', size: 'small', onclick: function() { self.sizeFilter = null; } }, 'All'),
          m('wa-button', { appearance: self.sizeFilter === '6KG' ? 'filled' : 'outlined', size: 'small', onclick: function() { self.sizeFilter = '6KG'; } }, '6KG'),
          m('wa-button', { appearance: self.sizeFilter === '12KG' ? 'filled' : 'outlined', size: 'small', onclick: function() { self.sizeFilter = '12KG'; } }, '12KG'),
          m('wa-button', { appearance: self.sizeFilter === '13KG' ? 'filled' : 'outlined', size: 'small', onclick: function() { self.sizeFilter = '13KG'; } }, '13KG'),
          m('wa-button', { appearance: self.sizeFilter === '20KG' ? 'filled' : 'outlined', size: 'small', onclick: function() { self.sizeFilter = '20KG'; } }, '20KG'),
        ]),
        self.isLoading
          ? m(SkeletonList, { count: 4 })
          : filtered.length === 0
            ? m(EmptyState, { title: self.sizeFilter ? 'No products match your filter.' : 'No products available.', icon: 'basket' })
            : m('div', filtered.map(function(p) {
                return m('.card-row', { onclick: function() { Router.push('product-detail', { product: p }); } }, [
                  m('.row-content', [
                    m('.row-title', p.name),
                    m('.row-subtitle', p.vendor + ' · ' + p.size)
                  ]),
                  m('.row-end', [
                    m('span', { style: { fontWeight: 600 } }, 'KES ' + (p.price_minor / 100).toFixed(2)),
                    m('wa-button', { appearance: 'outlined', size: 'small', onclick: function(e) { e.stopPropagation(); Store.addToCart(p); } }, 'Add')
                  ])
                ]);
              }))
      ])
    ]);
  }
};
