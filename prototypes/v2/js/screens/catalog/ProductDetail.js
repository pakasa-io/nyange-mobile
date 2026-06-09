var ProductDetail = {
  oninit: function(vnode) {
    this.product = vnode.attrs.product;
    this.quantity = 1;
  },
  view: function(vnode) {
    var self = this;
    var p = self.product;
    if (!p) return m('.screen', [m(TopBar, { title: 'Product' }), m('.screen-body', [m('p', 'Product not found.')])]);
    return m('.screen', [
      m(TopBar, { title: 'Product Details' }),
      m('.screen-body', [
        m('div', { style: { marginBottom: '16px' } }, [
          m('h2', { style: { margin: '0 0 8px' } }, p.name),
          p.status === 'INACTIVE' ? m('span.status-badge.INACTIVE', 'Inactive') : null
        ]),
        m('.detail-section', [
          m('.detail-row', [m('.detail-label', 'SKU'), m('.detail-value', p.sku)]),
          m('.detail-row', [m('.detail-label', 'Vendor'), m('.detail-value', p.vendor)]),
          m('.detail-row', [m('.detail-label', 'Size'), m('.detail-value', p.size)]),
          m('.detail-row', [m('.detail-label', 'Price'), m('.detail-value', 'KES ' + (p.price_minor / 100).toFixed(2))]),
        ]),
        m('.form-group', [
          m('label', 'Quantity'),
          m('wa-input', { type: 'number', min: '1', max: '99', value: String(self.quantity), oninput: function(e) { var v = parseInt(e.target.value); if (v >= 1 && v <= 99) self.quantity = v; else e.target.value = self.quantity; }, style: { width: '80px' } })
        ]),
        p.status === 'INACTIVE'
          ? m('wa-alert', { variant: 'warning' }, 'This product is not currently available.')
          : m('wa-button', { appearance: 'filled', style: { width: '100%', marginTop: '16px' }, onclick: function() {
              Store.addToCart(p, self.quantity);
              Router.push('cart');
            } }, 'Add to Cart')
      ])
    ]);
  }
};
