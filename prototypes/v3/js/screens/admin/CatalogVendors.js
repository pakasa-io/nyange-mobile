// js/screens/admin/CatalogVendors.js — admin vendor listing

const AdminCatalogVendors = {
  oninit(vnode) {
    this.isLoading = true; this.vendors = []; this.load()
  },
  load() { this.isLoading = true; m.redraw(); setTimeout(() => { this.vendors = [...VENDORS]; this.isLoading = false; m.redraw() }, 400) },
  view(vnode) {
    return m('.screen', { style:{display:'flex',flexDirection:'column',height:'100%'} }, [
      m(TopBar, { title:'Vendors', rightAction:Store.has('catalog.vendor.create') ? m('button.btn.btn-primary.btn-xs',{onclick:()=>Router.push('admin-catalog-vendor-edit',{vendorId:null})},'+ New') : null }),
      m('div',{style:{flex:1,overflowY:'auto',padding:'16px'}},[
        this.isLoading ? m(SkeletonList) : this.vendors.length === 0 ? m(EmptyState,{icon:'\uD83C\uDFED',title:'No vendors'})
          : this.vendors.map(v => m('div.card.bg-base-100.shadow-sm',{style:{padding:'12px',marginBottom:'8px',cursor:'pointer'},onclick:()=>Router.push('admin-catalog-vendor-edit',{vendorId:v.id})},[
              m('div',{style:{display:'flex',justifyContent:'space-between'}},[m('div',[m('div',{style:{fontWeight:'600'}},v.name),m('div',{style:{fontSize:'12px',color:'#666'}},v.contact_email)]),m(StatusBadge,{status:v.status})]),
            ])),
      ]),
    ]);
  }
};
Router.registry['admin-catalog-vendors'] = AdminCatalogVendors;
window.AdminCatalogVendors = AdminCatalogVendors;
