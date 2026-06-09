// js/screens/admin/CatalogProducts.js — admin product listing

const AdminCatalogProducts = {
  oninit(vnode) { this.isLoading = true; this.products = []; this.load() },
  load() { this.isLoading = true; m.redraw(); setTimeout(() => { this.products = [...PRODUCTS]; this.isLoading = false; m.redraw() }, 400) },
  view(vnode) {
    return m('.screen', { style:{display:'flex',flexDirection:'column',height:'100%'} }, [
      m(TopBar, { title:'Products', rightAction:Store.has('catalog.product.create') ? m('button.btn.btn-primary.btn-xs',{onclick:()=>Router.push('admin-catalog-product-edit',{productId:null})},'+ New') : null }),
      m('div',{style:{flex:1,overflowY:'auto',padding:'16px'}},[
        this.isLoading ? m(SkeletonList) : this.products.length === 0 ? m(EmptyState,{icon:'\uD83D\uDCE6',title:'No products'})
          : this.products.map(p => m('div.card.bg-base-100.shadow-sm',{style:{padding:'12px',marginBottom:'8px',cursor:'pointer'},onclick:()=>Router.push('admin-catalog-product-edit',{productId:p.id})},[
              m('div',{style:{display:'flex',justifyContent:'space-between'}},[m('div',[m('div',{style:{fontWeight:'600'}},p.name),m('div',{style:{fontSize:'12px',color:'#666'}},p.sku+' \u00B7 '+p.vendor+' \u00B7 '+p.size)]),m('div',{style:{textAlign:'right'}},[m('div',{style:{fontWeight:'700',color:'var(--color-primary, #6750A4)'}},formatKES(p.price_minor)),m(StatusBadge,{status:p.status})])]),
            ])),
      ]),
    ]);
  }
};
Router.registry['admin-catalog-products'] = AdminCatalogProducts;
window.AdminCatalogProducts = AdminCatalogProducts;
