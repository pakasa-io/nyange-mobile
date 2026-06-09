// js/screens/admin/GrantPermission.js — admin grant permission form

const AdminGrantPermission = {
  oninit(vnode) {
    this.userId = vnode.attrs.userId || ''
    this.action = ''
    this.resource = 'OUTLET-001'
    this.isSubmitting = false
  },
  get canSubmit() { return this.userId && this.action },
  view(vnode) {
    const allActions = Object.values(GRANT_PRESETS).flat()
    const uniqueActions = [...new Set(allActions)].sort()
    return m('.screen',{style:{display:'flex',flexDirection:'column',height:'100%'}},[
      m(TopBar,{title:'Grant Permission',onBack:()=>Router.pop()}),
      m('div',{style:{flex:1,overflowY:'auto',padding:'16px'}},[
        m('label.form-control',{style:{marginBottom:'12px'}},[
          m('div.label',m('span.label-text','User ID')),
          m('input.input.input-bordered',{value:this.userId,placeholder:'USER-xxx',oninput:e=>{this.userId=e.target.value}}),
        ]),
        m('label.form-control',{style:{marginBottom:'12px'}},[
          m('div.label',m('span.label-text','Action')),
          m('select.select.select-bordered',{onchange:e=>{this.action=e.target.value}},[
            m('option',{value:'',disabled:true,selected:!this.action},'Select action…'),
            ...uniqueActions.map(a=>m('option',{value:a,selected:this.action===a},a.replace(/\./g,' '))),
          ]),
        ]),
        m('label.form-control',{style:{marginBottom:'12px'}},[
          m('div.label',m('span.label-text','Resource')),
          m('input.input.input-bordered',{value:this.resource,oninput:e=>{this.resource=e.target.value}}),
        ]),
      ]),
      m('div',{style:{padding:'16px'}},[
        m('button.btn.btn-primary.w-full',{
          disabled:!this.canSubmit||this.isSubmitting,
          onclick:()=>{this.isSubmitting=true;setTimeout(()=>{this.isSubmitting=false;Router.pop()},600)}
        },this.isSubmitting?'Granting…':'Grant Permission'),
      ]),
    ])
  }
};
Router.registry['admin-grant-permission'] = AdminGrantPermission;
window.AdminGrantPermission = AdminGrantPermission;
