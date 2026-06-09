// js/screens/admin/CatalogProductEdit.js — admin product edit/create

const AdminCatalogProductEdit = {
  oninit(vnode) {
    const pId = vnode.attrs.productId
    const p = pId ? getProduct(pId) : null
    this.productId = pId; this.isNew = !pId
    this.name = p ? p.name : ''; this.vendor = p ? p.vendor : ''; this.size = p ? p.size : '12KG'
    this.price = p ? Math.floor(p.price_minor/100) : ''; this.status = p ? p.status : 'ACTIVE'
    this.isSaving = false
  },
  get canSubmit() { return this.name.length >= 2 && this.vendor.length >= 2 && parseInt(this.price) > 0 },
  view(vnode) {
    const sizes = ['6KG','12KG','13KG','20KG']
    return m('.screen', { style:{display:'flex',flexDirection:'column',height:'100%'} }, [
      m(TopBar, { title:this.isNew ? 'New Product' : 'Edit Product', onBack:() => Router.pop() }),
      m('div',{style:{flex:1,overflowY:'auto',padding:'16px'}},[
        m('label.form-control',{style:{marginBottom:'12px'}},[m('div.label',m('span.label-text','Name')),m('input.input.input-bordered',{value:this.name,oninput:e=>{this.name=e.target.value}})]),
        m('label.form-control',{style:{marginBottom:'12px'}},[m('div.label',m('span.label-text','Vendor')),m('input.input.input-bordered',{value:this.vendor,oninput:e=>{this.vendor=e.target.value}})]),
        m('label.form-control',{style:{marginBottom:'12px'}},[m('div.label',m('span.label-text','Size')),m('select.select.select-bordered',{onchange:e=>{this.size=e.target.value}},sizes.map(s=>m('option',{value:s,selected:this.size===s},s)))]),
        m('label.form-control',{style:{marginBottom:'12px'}},[m('div.label',m('span.label-text','Price (KES)')),m('input.input.input-bordered',{type:'number',value:this.price,oninput:e=>{this.price=e.target.value}})]),
        this.isNew ? null : m('label.form-control',{style:{marginBottom:'12px'}},[m('div.label',m('span.label-text','Status')),m('select.select.select-bordered',{onchange:e=>{this.status=e.target.value}},[m('option',{value:'ACTIVE',selected:this.status==='ACTIVE'},'Active'),m('option',{value:'INACTIVE',selected:this.status==='INACTIVE'},'Inactive')])]),
      ]),
      m('div',{style:{padding:'16px'}},[m('button.btn.btn-primary.w-full',{disabled:!this.canSubmit||this.isSaving,onclick:()=>{this.isSaving=true;setTimeout(()=>{this.isSaving=false;Router.pop()},400)}},this.isSaving?'Saving…':'Save')]),
    ]);
  }
};
Router.registry['admin-catalog-product-edit'] = AdminCatalogProductEdit;
window.AdminCatalogProductEdit = AdminCatalogProductEdit;
