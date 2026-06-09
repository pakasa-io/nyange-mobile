// js/screens/sales/WalkIn.js — walk-in sale screen

const WalkIn = {
  oninit(vnode) {
    this.selectedProduct = null
    this.qty = 1
    this.cashReceived = ''
    this.items = []
    this.isSubmitting = false
  },

  get total() {
    return this.items.reduce((sum, i) => sum + i.price_minor * i.qty, 0);
  },

  get canSubmit() {
    return this.items.length > 0 && parseInt(this.cashReceived) === this.total;
  },

  view(vnode) {
    const activeProducts = PRODUCTS.filter(p => p.status === 'ACTIVE');

    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%' } }, [
      m(TopBar, { title: 'Walk-In Sale', onBack: () => Router.pop() }),

      m('div', { style: { flex:1, overflowY:'auto', padding:'16px' } }, [
        // Add product
        m('div.card.bg-base-100.shadow-sm', { style: { padding:'16px', marginBottom:'16px' } }, [
          m('div', { style: { fontWeight:'600', marginBottom:'8px' } }, 'Add Product'),
          m('select.select.select-bordered.w-full', {
            style: { marginBottom:'8px' },
            onchange: (e) => { this.selectedProduct = e.target.value; this.qty = 1; }
          }, [
            m('option', { value:'', disabled:true, selected:!this.selectedProduct }, 'Select product…'),
            ...activeProducts.map(p => m('option', { value:p.id, selected:this.selectedProduct === p.id }, p.name + ' \u00B7 ' + formatKES(p.price_minor))),
          ]),
          this.selectedProduct ? m('div', { style: { display:'flex', gap:'8px', alignItems:'center' } }, [
            m('button.btn.btn-outline.btn-xs.btn-circle', { onclick: () => { if (this.qty > 1) this.qty-- } }, '-'),
            m('span', { style: { fontWeight:'600' } }, this.qty),
            m('button.btn.btn-outline.btn-xs.btn-circle', { onclick: () => { this.qty++ } }, '+'),
            m('button.btn.btn-primary.btn-xs', {
              style: { marginLeft:'auto' },
              onclick: () => {
                const p = getProduct(this.selectedProduct);
                this.items.push({ name:p.name, price_minor:p.price_minor, qty:this.qty, vendor:p.vendor, size:p.size });
                this.selectedProduct = null;
                this.qty = 1;
              }
            }, 'Add'),
          ]) : null,
        ]),

        // Items list
        this.items.length > 0 ? m('div.card.bg-base-100.shadow-sm', { style: { padding:'16px', marginBottom:'16px' } }, [
          m('div', { style: { fontWeight:'600', marginBottom:'8px' } }, 'Sale Items'),
          ...this.items.map((item, idx) =>
            m('div', { style: { display:'flex', justifyContent:'space-between', padding:'4px 0', fontSize:'14px' } }, [
              m('span', item.name + ' \u00D7 ' + item.qty),
              m('span', [
                formatKES(item.price_minor * item.qty),
                m('button.btn.btn-ghost.btn-xs.btn-error', { style: { marginLeft:'8px' }, onclick: () => { this.items.splice(idx, 1); } }, '\u2715'),
              ]),
            ])
          ),
          m('div.divider'),
          m('div', { style: { display:'flex', justifyContent:'space-between', fontWeight:'700' } }, [
            m('span', 'Total'),
            m('span', formatKES(this.total)),
          ]),
        ]) : null,

        // Cash received
        this.items.length > 0 ? m('div.card.bg-base-100.shadow-sm', { style: { padding:'16px', marginBottom:'16px' } }, [
          m('div', { style: { fontWeight:'600', marginBottom:'8px' } }, 'Cash Received'),
          m('input.input.input-bordered.w-full', {
            type: 'number',
            placeholder: 'Amount in KES…',
            value: this.cashReceived,
            oninput: (e) => { this.cashReceived = e.target.value; }
          }),
          this.cashReceived && parseInt(this.cashReceived) !== this.total
            ? m('div', { style: { fontSize:'12px', color:'#B3261E', marginTop:'4px' } },
                parseInt(this.cashReceived) < this.total ? 'Amount is less than total' : 'Amount exceeds total')
            : null,
        ]) : null,
      ]),

      m('div', { style: { padding:'16px' } }, [
        m('button.btn.btn-primary.w-full', {
          disabled: !this.canSubmit || this.isSubmitting,
          onclick: () => {
            this.isSubmitting = true;
            setTimeout(() => {
              this.isSubmitting = false;
              Router.push('walk-in-confirmation', { items: this.items, total: this.total });
            }, 600);
          }
        }, this.isSubmitting ? 'Recording…' : 'Record Sale \u00B7 ' + formatKES(this.total)),
      ]),
    ]);
  }
};

Router.registry['walk-in'] = WalkIn;
window.WalkIn = WalkIn;
