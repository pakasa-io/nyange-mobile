// js/screens/admin/OutletsList.js — admin outlet listing

const AdminOutletsList = {
  oninit(vnode) {
    this.isLoading = true
    this.outlets = []
    this.load()
  },
  load() {
    this.isLoading = true; m.redraw()
    setTimeout(() => { this.outlets = [...OUTLETS]; this.isLoading = false; m.redraw() }, 400)
  },
  view(vnode) {
    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%' } }, [
      m(TopBar, { title: 'Outlets', rightAction: Store.has('outlets.create') ? m('button.btn.btn-primary.btn-xs', { onclick: () => Router.push('admin-outlet-create') }, '+ New') : null }),
      m('div', { style: { flex:1, overflowY:'auto', padding:'16px' } }, [
        this.isLoading ? m(SkeletonList) : this.outlets.length === 0 ? m(EmptyState, { icon:'\uD83C\uDFE2', title:'No outlets' })
          : this.outlets.map(o => m('div.card.bg-base-100.shadow-sm', { style:{padding:'12px',marginBottom:'8px',cursor:'pointer'}, onclick:() => Router.push('admin-outlet-detail',{outletId:o.id}) }, [
              m('div',{style:{display:'flex',justifyContent:'space-between'}},[
                m('div',[m('div',{style:{fontWeight:'600'}},o.name),m('div',{style:{fontSize:'13px',color:'#666'}},o.region)]),
                m(StatusBadge, { status:o.status }),
              ]),
            ])),
      ]),
    ]);
  }
};
Router.registry['admin-outlets-list'] = AdminOutletsList;
window.AdminOutletsList = AdminOutletsList;
