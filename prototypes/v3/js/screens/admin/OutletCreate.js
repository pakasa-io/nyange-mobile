// js/screens/admin/OutletCreate.js — admin outlet create

const AdminOutletCreate = {
  oninit(vnode) {
    this.name = ''; this.region = ''; this.isSaving = false
  },
  get canSubmit() { return this.name.length >= 2 && this.region.length >= 2 },
  view(vnode) {
    return m('.screen', { style:{display:'flex',flexDirection:'column',height:'100%'} }, [
      m(TopBar, { title:'New Outlet', onBack:() => Router.pop() }),
      m('div',{style:{flex:1,overflowY:'auto',padding:'16px'}},[
        m('label.form-control',{style:{marginBottom:'12px'}},[m('div.label',m('span.label-text','Name')),m('input.input.input-bordered',{value:this.name,placeholder:'Outlet name…',oninput:e=>{this.name=e.target.value}})]),
        m('label.form-control',{style:{marginBottom:'12px'}},[m('div.label',m('span.label-text','Region')),m('input.input.input-bordered',{value:this.region,placeholder:'e.g. Nairobi',oninput:e=>{this.region=e.target.value}})]),
      ]),
      m('div',{style:{padding:'16px'}},[m('button.btn.btn-primary.w-full',{disabled:!this.canSubmit||this.isSaving,onclick:()=>{this.isSaving=true;setTimeout(()=>{this.isSaving=false;Router.pop()},400)}},this.isSaving?'Creating…':'Create Outlet')]),
    ]);
  }
};
Router.registry['admin-outlet-create'] = AdminOutletCreate;
window.AdminOutletCreate = AdminOutletCreate;
