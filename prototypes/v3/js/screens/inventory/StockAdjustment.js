// js/screens/inventory/StockAdjustment.js — stock adjustment form

const StockAdjustment = {
  oninit(vnode) {
    this.vendor = ''
    this.size = ''
    this.reason = ''
    this.delta = 0
    this.note = ''
    this.isSubmitting = false
  },

  get canSubmit() {
    return this.vendor && this.size && this.reason && this.delta !== 0;
  },

  view(vnode) {
    const vendors = [...new Set(INVENTORY.map(i => i.vendor))];
    const sizes = ['6KG', '12KG', '13KG', '20KG'];
    const reasons = [
      { id:'OPENING_BALANCE', label:'Opening Balance', sign:'positive' },
      { id:'RESTOCK', label:'Restock', sign:'positive' },
      { id:'CORRECTION', label:'Correction', sign:'either' },
      { id:'DAMAGE_LOSS', label:'Damage / Loss', sign:'negative' },
      { id:'FOUND', label:'Found', sign:'positive' },
    ];

    const selectedReason = reasons.find(r => r.id === this.reason);

    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%' } }, [
      m(TopBar, { title: 'Stock Adjustment', onBack: () => Router.pop() }),

      m('div', { style: { flex:1, overflowY:'auto', padding:'16px' } }, [
        m('label.form-control', { style: { marginBottom:'12px' } }, [
          m('div.label', m('span.label-text', 'Vendor')),
          m('select.select.select-bordered', {
            onchange: (e) => { this.vendor = e.target.value; }
          }, [
            m('option', { value:'', disabled:true, selected:!this.vendor }, 'Select vendor…'),
            ...vendors.map(v => m('option', { value:v, selected:this.vendor === v }, v)),
          ]),
        ]),

        m('label.form-control', { style: { marginBottom:'12px' } }, [
          m('div.label', m('span.label-text', 'Size')),
          m('select.select.select-bordered', {
            onchange: (e) => { this.size = e.target.value; }
          }, [
            m('option', { value:'', disabled:true, selected:!this.size }, 'Select size…'),
            ...sizes.map(s => m('option', { value:s, selected:this.size === s }, s)),
          ]),
        ]),

        m('label.form-control', { style: { marginBottom:'12px' } }, [
          m('div.label', m('span.label-text', 'Reason')),
          m('select.select.select-bordered', {
            onchange: (e) => { this.reason = e.target.value; this.delta = 0; }
          }, [
            m('option', { value:'', disabled:true, selected:!this.reason }, 'Select reason…'),
            ...reasons.map(r => m('option', { value:r.id, selected:this.reason === r.id }, r.label)),
          ]),
        ]),

        selectedReason ? m('label.form-control', { style: { marginBottom:'12px' } }, [
          m('div.label', m('span.label-text', 'Quantity Change')),
          m('input.input.input-bordered', {
            type: 'number',
            value: this.delta || '',
            placeholder: 'e.g. 5 or -3',
            oninput: (e) => { this.delta = parseInt(e.target.value) || 0; }
          }),
          selectedReason.sign === 'positive'
            ? m('div.label', m('span.label-text-alt', { style: { color:'#999' } }, 'Positive values only')
            : selectedReason.sign === 'negative'
              ? m('div.label', m('span.label-text-alt', { style: { color:'#999' } }, 'Negative values only')
              : m('div.label', m('span.label-text-alt', { style: { color:'#999' } }, 'Enter a positive or negative value')
          ),
        ]) : null,

        m('label.form-control', { style: { marginBottom:'12px' } }, [
          m('div.label', m('span.label-text', 'Note (optional)')),
          m('textarea.textarea.textarea-bordered', {
            rows: 2,
            value: this.note,
            placeholder: 'Reason for adjustment…',
            oninput: (e) => { this.note = e.target.value; }
          }),
        ]),
      ]),

      m('div', { style: { padding:'16px' } }, [
        m('button.btn.btn-primary.w-full', {
          disabled: !this.canSubmit || this.isSubmitting,
          onclick: () => {
            this.isSubmitting = true;
            setTimeout(() => {
              this.isSubmitting = false;
              Router.pop();
            }, 600);
          }
        }, this.isSubmitting ? 'Saving…' : 'Save Adjustment'),
      ]),
    ]);
  }
};

Router.registry['inventory-stock-adjustment'] = StockAdjustment;
window.StockAdjustment = StockAdjustment;
