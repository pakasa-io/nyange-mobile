// js/screens/admin/UserDetail.js — admin user detail

const AdminUserDetail = {
  oninit(vnode) {
    this.userId = vnode.attrs.userId
    this.user = USERS.find(u => u.id === this.userId)
  },
  view(vnode) {
    const u = this.user
    if (!u) return m('.screen',m(ErrorBanner,{message:'User not found'}))
    return m('.screen',{style:{display:'flex',flexDirection:'column',height:'100%'}},[
      m(TopBar,{title:u.display_name,onBack:()=>Router.pop()}),
      m('div',{style:{padding:'16px'}},[
        m(StatusBadge,{status:u.status}),
        m('div.card.bg-base-100.shadow-sm',{style:{padding:'16px',marginTop:'12px',marginBottom:'16px'}},[
          m('div',{style:{fontWeight:'600',marginBottom:'8px'}},'Details'),
          m('div',{style:{fontSize:'14px',padding:'2px 0'}},m('strong','Phone: '),u.phone),
          m('div',{style:{fontSize:'14px',padding:'2px 0'}},m('strong','ID: '),u.id),
        ]),
        Store.has('identity.permission.grant') ? m('button.btn.btn-primary',{style:{marginBottom:'8px'},onclick:()=>Router.push('admin-grant-permission',{userId:u.id})},'Grant Permission') : null,
        Store.has('identity.permission.read') ? m('button.btn.btn-outline',{onclick:()=>Router.push('admin-effective-permissions',{userId:u.id})},'View Permissions') : null,
      ]),
    ])
  }
};
Router.registry['admin-user-detail'] = AdminUserDetail;
window.AdminUserDetail = AdminUserDetail;
