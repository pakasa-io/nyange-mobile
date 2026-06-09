// js/screens/delivery/Complete.js — delivery agent: complete delivery (COD + swaps)

const DeliveryComplete = {
  oninit(vnode) {
    this.taskId = vnode.attrs.taskId
    this.task = TASKS.find(t => t.id === this.taskId)
    this.cashConfirmed = false
    this.swapVendors = {}
    this.isSubmitting = false
  },

  get canSubmit() {
    return this.cashConfirmed && this.task;
  },

  view(vnode) {
    const t = this.task;
    if (!t) return m('.screen', m(ErrorBanner, { message: 'Task not found' }));

    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%' } }, [
      m(TopBar, { title: 'Complete Delivery', onBack: () => Router.pop() }),

      m('div', { style: { flex:1, overflowY:'auto', padding:'16px' } }, [
        // Task summary
        m('div.card.bg-base-100.shadow-sm', { style: { padding:'16px', marginBottom:'16px' } }, [
          m('div', { style: { fontWeight:'600', marginBottom:'8px' } }, 'Task #' + t.id),
          m('div', t.customer_name + ' \u00B7 ' + t.address),
        ]),

        // COD amount (read-only)
        m('div.card.bg-base-100.shadow-sm', { style: { padding:'16px', marginBottom:'16px' } }, [
          m('div', { style: { fontWeight:'600', marginBottom:'4px' } }, 'COD Amount'),
          m('div', { style: { fontSize:'24px', fontWeight:'700', color:'var(--color-primary, #6750A4)' } }, formatKES(t.cash_to_collect_minor)),
        ]),

        // Items delivered
        m('div.card.bg-base-100.shadow-sm', { style: { padding:'16px', marginBottom:'16px' } }, [
          m('div', { style: { fontWeight:'600', marginBottom:'8px' } }, 'Items Delivered'),
          ...t.items.map(item => m('div', { style: { fontSize:'14px', padding:'2px 0' } }, item.qty + '\u00D7 ' + item.name)),
        ]),

        // Empty returns
        t.empties_to_return > 0 ? m('div.card.bg-base-100.shadow-sm', { style: { padding:'16px', marginBottom:'16px' } }, [
          m('div', { style: { fontWeight:'600', marginBottom:'8px' } }, 'Empty Cylinder Returns'),
          m('div', { style: { fontSize:'14px' } }, t.empties_to_return + ' empty cylinders to collect'),
        ]) : null,

        // Cash acknowledgment
        m('label', { style: { display:'flex', alignItems:'center', gap:'8px', padding:'16px', cursor:'pointer' } }, [
          m('input.checkbox', {
            type: 'checkbox',
            checked: this.cashConfirmed,
            onchange: (e) => { this.cashConfirmed = e.target.checked; }
          }),
          m('span', { style: { fontSize:'14px' } }, 'I confirm I collected the cash from the customer'),
        ]),
      ]),

      // Submit
      m('div', { style: { padding:'16px', borderTop:'1px solid #eee' } }, [
        m('button.btn.btn-primary.w-full', {
          disabled: !this.canSubmit || this.isSubmitting,
          onclick: () => {
            this.isSubmitting = true;
            setTimeout(() => {
              this.isSubmitting = false;
              t.status = 'DELIVERED';
              Router.replace('home', {});
            }, 600);
          }
        }, this.isSubmitting ? 'Completing…' : 'Complete Delivery'),
      ]),
    ]);
  }
};

Router.registry['delivery-complete'] = DeliveryComplete;
window.DeliveryComplete = DeliveryComplete;
