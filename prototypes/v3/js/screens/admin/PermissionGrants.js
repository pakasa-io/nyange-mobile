// js/screens/admin/PermissionGrants.js — admin permission grants list

const AdminPermissionGrants = {
  oninit(vnode) {
    this.isLoading = true; this.grants = []; this.load()
  },
  load() { this.isLoading=true; m.redraw(); setTimeout(()=>{this.grants=[
    {id:'GRT-001',user_id:'USER-002',user_name:'David Kamau',action:'fulfillment.task.assign',resource:'OUTLET-001',status:'ACTIVE'},
    {id:'GRT-002',user_id:'USER-002',user_name:'David Kamau',action:'fulfillment.task.pickup',resource:'OUTLET-001',status:'ACTIVE'},
    {id:'GRT-003',user_id:'USER-003',user_name:'Grace Wanjiru',action:'cash.report.accept',resource:'OUTLET-001',status:'ACTIVE'},
  ];this.isLoading=false;m.redraw()},400)},
  view(vnode) {
    return m('.screen',{style:{display:'flex',flexDirection:'column',height:'100%'}},[
      m(TopBar,{title:'Permission Grants',rightAction:Store.has('identity.permission.grant')?m('button.btn.btn-primary.btn-xs',{onclick:()=>Router.push('admin-grant-permission',{})},'+ Grant'):null}),
      m('div',{style:{flex:1,overflowY:'auto',padding:'16px'}},[
        this.isLoading?m(SkeletonList):this.grants.length===0?m(EmptyState,{icon:'\uD83D\uDD11',title:'No permission grants configured'})
          :this.grants.map(g=>m('div.card.bg-base-100.shadow-sm',{style:{padding:'12px',marginBottom:'8px'}},[
            m('div',{style:{display:'flex',justifyContent:'space-between'}},[
              m('div',[m('div',{style:{fontWeight:'500',fontSize:'14px'}},g.user_name),m('div',{style:{fontSize:'12px',color:'#666'}},g.action.replace(/\./g,' '))]),
              Store.has('identity.permission.revoke')?m('button.btn.btn-ghost.btn-xs.btn-error',{onclick:()=>{g.status='REVOKED'}},'Revoke'):null,
            ]),
          ])),
      ]),
    ])
  }
};
Router.registry['admin-permission-grants'] = AdminPermissionGrants;
window.AdminPermissionGrants = AdminPermissionGrants;
