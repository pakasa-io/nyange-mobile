// js/screens/admin/OutletDetail.js — admin outlet detail

const AdminOutletDetail = {
  oninit(vnode) {
    this.outletId = vnode.attrs.outletId
    this.outlet = OUTLETS.find(o => o.id === this.outletId)
    this.showClose = false
  },
  view(vnode) {
    const o = this.outlet
    if (!o) return m('.screen', m(ErrorBanner, { message:'Outlet not found' }))
    return m('.screen', { style:{display:'flex',flexDirection:'column',height:'100%'} }, [
      m(TopBar, { title:o.name, onBack:() => Router.pop() }),
      m('div',{style:{flex:1,overflowY:'auto',padding:'16px'}},[
        m(StatusBadge, { status:o.status }),
        m('div.card.bg-base-100.shadow-sm',{style:{padding:'16px',marginTop:'12px',marginBottom:'16px'}},[
          m('div',{style:{fontWeight:'600',marginBottom:'8px'}},'Details'),
          m('div',{style:{fontSize:'14px',padding:'2px 0'}},m('strong','Region: '),o.region),
          m('div',{style:{fontSize:'14px',padding:'2px 0'}},m('strong','ID: '),o.id),
        ]),
        Store.has('outlets.update') ? m('button.btn.btn-outline',{style:{marginBottom:'8px'},onclick:() => Router.push('admin-outlet-edit',{outletId:o.id})},'Edit Outlet') : null,
        o.status !== 'CLOSED' && Store.has('outlets.close') ? m('button.btn.btn-outline.btn-error',{onclick:()=>{this.showClose=true}},'Close Outlet') : null,
      ]),
      this.showClose ? m(ConfirmDialog,{open:true,title:'Close Outlet?',body:'Close '+o.name+' permanently? This cannot be undone.',confirmLabel:'Close',cancelLabel:'Cancel',destructive:true,
        onConfirm:()=>{o.status='CLOSED';this.showClose=false},
        onCancel:()=>{this.showClose=false}}) : null,
    ]);
  }
};
Router.registry['admin-outlet-detail'] = AdminOutletDetail;
window.AdminOutletDetail = AdminOutletDetail;
