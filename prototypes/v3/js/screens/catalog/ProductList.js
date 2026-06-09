// js/screens/catalog/ProductList.js — catalog product listing

const CatalogProductList = {
  oninit(vnode) {
    this.isLoading = true
    this.products = []
    this.error = null
    this.filterSize = null
    this.load()
  },

  load() {
    this.isLoading = true
    m.redraw()
    setTimeout(() => {
      this.products = PRODUCTS.filter(p => p.status === 'ACTIVE')
      this.isLoading = false
      m.redraw()
    }, 400)
  },

  get filteredProducts() {
    if (!this.filterSize) return this.products;
    return this.products.filter(p => p.size === this.filterSize);
  },

  view(vnode) {
    const sizes = ['6KG', '12KG', '13KG', '20KG'];

    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%' } }, [
      // Top bar
      m(TopBar, {
        title: 'Catalog',
        rightAction: Store.cartCount() > 0
          ? m('span', { style: { position:'relative', cursor:'pointer' }, onclick: () => Router.push('cart') }, [
              '\uD83D\uDED2',
              m('span.badge.badge-error.badge-xs', { style: { position:'absolute', top:'-8px', right:'-10px' } }, Store.cartCount()),
            ])
          : null,
      }),

      // Size filter chips
      m('div', { style: { padding:'8px 16px', display:'flex', gap:'6px', overflowX:'auto' } }, [
        m('button.btn.btn-xs' + (!this.filterSize ? '.btn-primary' : '.btn-outline'),
          { onclick: () => { this.filterSize = null; } }, 'All'),
        ...sizes.map(s =>
          m('button.btn.btn-xs' + (this.filterSize === s ? '.btn-primary' : '.btn-outline'),
            { onclick: () => { this.filterSize = s; } }, s)
        ),
      ]),

      // Product list
      m('div', { style: { flex:1, overflowY:'auto', padding:'0 16px 16px' } }, [
        this.isLoading
          ? m(SkeletonList, { count: 4 })
          : this.error
            ? m(ErrorBanner, { message: this.error, onRetry: () => this.load() })
            : this.filteredProducts.length === 0
              ? m(EmptyState, { icon: '\uD83D\uDCE6', title: 'No products found', body: this.filterSize ? 'No products for size ' + this.filterSize : 'No products available' })
              : this.filteredProducts.map(p =>
                  m('div.card.bg-base-100.shadow-sm', {
                    style: { padding:'16px', marginBottom:'8px', cursor:'pointer' },
                    onclick: () => Router.push('catalog-product-detail', { productId: p.id })
                  }, [
                    m('div', { style: { display:'flex', justifyContent:'space-between', alignItems:'flex-start' } }, [
                      m('div', [
                        m('div', { style: { fontWeight:'600', fontSize:'16px' } }, p.name),
                        m('div', { style: { fontSize:'13px', color:'#666' } }, p.vendor + ' \u00B7 ' + p.size),
                      ]),
                      m('div', { style: { textAlign:'right' } }, [
                        m('div', { style: { fontWeight:'700', fontSize:'18px', color:'var(--color-primary, #6750A4)' } }, formatKES(p.price_minor)),
                        m('div', { style: { fontSize:'12px', color:'#999' } }, 'SKU: ' + p.sku),
                      ]),
                    ]),
                    m('button.btn.btn-primary.btn-sm', {
                      style: { marginTop:'8px' },
                      onclick: (e) => { e.stopPropagation(); Store.addToCart(p.id, 1); m.redraw(); }
                    }, 'Add to Cart'),
                  ])
                ),
      ]),
    ]);
  }
};

Router.registry['catalog-product-list'] = CatalogProductList;
window.CatalogProductList = CatalogProductList;
