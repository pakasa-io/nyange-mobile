// js/screens/catalog/ProductDetail.js — product detail view

const CatalogProductDetail = {
  oninit(vnode) {
    this.productId = vnode.attrs.productId
    this.product = getProduct(this.productId)
    this.qty = 1
    this.isLoading = false
  },

  view(vnode) {
    const p = this.product;
    if (!p) return m('.screen', m(ErrorBanner, { message: 'Product not found' }));

    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%' } }, [
      m(TopBar, { title: p.name, onBack: () => Router.pop() }),

      m('div', { style: { flex:1, overflowY:'auto', padding:'16px' } }, [
        // Product image placeholder
        m('div', { style: { width:'100%', height:'200px', background:'#f5f5f5', borderRadius:'12px', display:'flex', alignItems:'center', justifyContent:'center', marginBottom:'16px' } },
          m('span', { style: { fontSize:'64px' } }, '\uD83D\uDD15')
        ),

        // Product info card
        m('div.card.bg-base-100.shadow-sm', { style: { padding:'16px', marginBottom:'16px' } }, [
          m('div', { style: { fontSize:'20px', fontWeight:'700', color:'var(--color-primary, #6750A4)', marginBottom:'4px' } }, formatKES(p.price_minor)),
          m('div', { style: { fontSize:'14px', color:'#666' } }, 'SKU: ' + p.sku),
          m('div.divider', { style: { margin:'12px 0' } }),
          m('div', { style: { display:'flex', gap:'24px' } }, [
            m('div', [
              m('div', { style: { fontSize:'12px', color:'#999' } }, 'Vendor'),
              m('div', { style: { fontWeight:'500' } }, p.vendor),
            ]),
            m('div', [
              m('div', { style: { fontSize:'12px', color:'#999' } }, 'Size'),
              m('div', { style: { fontWeight:'500' } }, p.size),
            ]),
            m('div', [
              m('div', { style: { fontSize:'12px', color:'#999' } }, 'Status'),
              m(StatusBadge, { status: p.status }),
            ]),
          ]),
        ]),

        // Quantity selector
        m('div', { style: { display:'flex', alignItems:'center', gap:'12px', marginBottom:'16px' } }, [
          m('button.btn.btn-outline.btn-sm.btn-circle', {
            onclick: () => { if (this.qty > 1) { this.qty--; } }
          }, '-'),
          m('span', { style: { fontSize:'18px', fontWeight:'600', minWidth:'32px', textAlign:'center' } }, this.qty),
          m('button.btn.btn-outline.btn-sm.btn-circle', {
            onclick: () => { this.qty++; }
          }, '+'),
          m('span', { style: { color:'#666', fontSize:'14px', marginLeft:'8px' } }, '\u00D7 ' + formatKES(p.price_minor)),
        ]),
      ]),

      // Add to cart footer
      m('div', { style: { padding:'16px', borderTop:'1px solid #eee' } }, [
        m('button.btn.btn-primary.w-full', {
          disabled: p.status !== 'ACTIVE',
          onclick: () => {
            Store.addToCart(p.id, this.qty);
            Router.pop();
          }
        }, p.status === 'ACTIVE' ? 'Add ' + this.qty + ' to Cart \u00B7 ' + formatKES(p.price_minor * this.qty) : 'Unavailable'),
      ]),
    ]);
  }
};

Router.registry['catalog-product-detail'] = CatalogProductDetail;
window.CatalogProductDetail = CatalogProductDetail;
