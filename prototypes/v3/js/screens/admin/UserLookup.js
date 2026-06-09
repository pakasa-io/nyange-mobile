// js/screens/admin/UserLookup.js — admin user lookup by phone

const AdminUserLookup = {
  oninit(vnode) { this.phone=''; this.results=[]; this.searched=false },
  view(vnode) {
    return m('.screen',{style:{display:'flex',flexDirection:'column',height:'100%'}},[
      m(TopBar,{title:'User Lookup'}),
      m('div',{style:{padding:'12px 16px'}},[
        m('div',{style:{display:'flex',gap:'8px'}},[
          m('input.input.input-bordered',{style:{flex:1},placeholder:'Phone number…',value:this.phone,oninput:e=>{this.phone=e.target.value}}),
          m('button.btn.btn-primary.btn-sm',{onclick:()=>{this.results=USERS.filter(u=>u.phone.includes(this.phone));this.searched=true}},'Search'),
        ]),
      ]),
      m('div',{style:{flex:1,overflowY:'auto',padding:'16px'}},[
        this.searched && this.results.length===0 ? m(EmptyState,{icon:'\uD83D\uDD0D',title:'No users found'}) : null,
        this.results.map(u=>m('div.card.bg-base-100.shadow-sm',{style:{padding:'12px',marginBottom:'8px',cursor:'pointer'},onclick:()=>Router.push('admin-user-detail',{userId:u.id})},[
          m('div',{style:{display:'flex',justifyContent:'space-between'}},[
            m('div',[m('div',{style:{fontWeight:'600'}},u.display_name),m('div',{style:{fontSize:'13px',color:'#666'}},u.phone)]),
            m(StatusBadge,{status:u.status}),
          ]),
        ])),
      ]),
    ])
  }
};
Router.registry['admin-user-lookup'] = AdminUserLookup;
window.AdminUserLookup = AdminUserLookup;
