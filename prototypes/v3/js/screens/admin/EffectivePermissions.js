// js/screens/admin/EffectivePermissions.js — admin effective permissions for a user

const AdminEffectivePermissions = {
  oninit(vnode) {
    this.userId = vnode.attrs.userId
    this.user = USERS.find(u=>u.id===this.userId)
    this.grants = [
      {action:'orders.create',resource:'OUTLET-001',source:'GRT-010'},
      {action:'notifications.read',resource:'*',source:'GRT-011'},
      {action:'identity.me.read',resource:'*',source:'GRT-012'},
    ]
  },
  view(vnode) {
    return m('.screen',{style:{display:'flex',flexDirection:'column',height:'100%'}},[
      m(TopBar,{title:'Effective Permissions',onBack:()=>Router.pop()}),
      m('div',{style:{padding:'16px'}},[
        this.user?m('div.card.bg-base-100.shadow-sm',{style:{padding:'16px',marginBottom:'16px'}},[
          m('div',{style:{fontWeight:'600',marginBottom:'4px'}},this.user.display_name),
          m('div',{style:{fontSize:'14px',color:'#666'}},this.user.phone),
        ]):null,
        m('div',{style:{fontWeight:'600',marginBottom:'8px'}},'Permissions ('+this.grants.length+')'),
        ...this.grants.map(g=>m('div.card.bg-base-100.shadow-sm',{style:{padding:'12px',marginBottom:'8px'}},[
          m('div',g.action.replace(/\./g,' ')),
          m('div',{style:{fontSize:'12px',color:'#666'}},'Resource: '+g.resource+' \u00B7 Grant: '+g.source),
        ])),
      ]),
    ])
  }
};
Router.registry['admin-effective-permissions'] = AdminEffectivePermissions;
window.AdminEffectivePermissions = AdminEffectivePermissions;
