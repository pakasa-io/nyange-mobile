// js/screens/admin/CatalogVendorEdit.js — admin vendor edit/create

const AdminCatalogVendorEdit = {
  oninit(vnode) {
    const vId = vnode.attrs.vendorId
    const v = vId ? VENDORS.find(x => x.id === vId) : null
    this.vendorId = vId; this.isNew = !vId
    this.name = v ? v.name : ''; this.email = v ? v.contact_email : ''
    this.status = v ? v.status : 'ACTIVE'
    this.isSaving = false
  },
  get canSubmit() { return this.name.length >= 2 },
  view(vnode) {
    return m('.screen', { style:{display:'flex',flexDirection:'column',height:'100%'} }, [
      m(TopBar, { title:this.isNew ? 'New Vendor' : 'Edit Vendor', onBack:() => Router.pop() }),
      m('div',{style:{flex:1,overflowY:'auto',padding:'16px'}},[
        m('label.form-control',{style:{marginBottom:'12px'}},[m('div.label',m('span.label-text','Name')),m('input.input.input-bordered',{value:this.name,oninput:e=>{this.name=e.target.value}})]),
        m('label.form-control',{style:{marginBottom:'12px'}},[m('div.label',m('span.label-text','Contact Email')),m('input.input.input-bordered',{type:'email',value:this.email,oninput:e=>{this.email=e.target.value}})]),
        this.isNew ? null : m('label.form-control',{style:{marginBottom:'12px'}},[m('div.label',m('span.label-text','Status')),m('select.select.select-bordered',{onchange:e=>{this.status=e.target.value}},[m('option',{value:'ACTIVE',selected:this.status==='ACTIVE'},'Active'),m('option',{value:'INACTIVE',selected:this.status==='INACTIVE'},'Inactive')])]),
      ]),
      m('div',{style:{padding:'16px'}},[m('button.btn.btn-primary.w-full',{disabled:!this.canSubmit||this.isSaving,onclick:()=>{this.isSaving=true;setTimeout(()=>{this.isSaving=false;Router.pop()},400)}},this.isSaving?'Saving…':'Save')]),
    ]);
  }
};
Router.registry['admin-catalog-vendor-edit'] = AdminCatalogVendorEdit;
window.AdminCatalogVendorEdit = AdminCatalogVendorEdit;
