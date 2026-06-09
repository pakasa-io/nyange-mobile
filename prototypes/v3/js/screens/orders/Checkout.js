// js/screens/orders/Checkout.js — checkout form

const Checkout = {
  oninit(vnode) {
    this.address = ''
    this.city = ''
    this.note = ''
    this.isSubmitting = false
  },

  get canSubmit() {
    return this.address.length >= 5 && this.city.length >= 2 && Store.cartCount() > 0;
  },

  view(vnode) {
    const cartItems = Store.cart;
    const total = Store.cartTotal();

    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%' } }, [
      m(TopBar, { title: 'Checkout', onBack: () => Router.pop() }),

      m('div', { style: { flex:1, overflowY:'auto', padding:'16px' } }, [
        // Order summary
        m('div.card.bg-base-100.shadow-sm', { style: { padding:'16px', marginBottom:'16px' } }, [
          m('div', { style: { fontWeight:'600', marginBottom:'8px' } }, 'Order Summary'),
          ...cartItems.map(item =>
            m('div', { style: { display:'flex', justifyContent:'space-between', fontSize:'14px', padding:'4px 0' } }, [
              m('span', item.name + ' \u00D7 ' + item.qty),
              m('span', formatKES(item.price_minor * item.qty)),
            ])
          ),
          m('div.divider', { style: { margin:'8px 0' } }),
          m('div', { style: { display:'flex', justifyContent:'space-between', fontWeight:'700' } }, [
            m('span', 'Total'),
            m('span', { style: { color:'var(--color-primary, #6750A4)' } }, formatKES(total)),
          ]),
          m('div', { style: { fontSize:'12px', color:'#999', marginTop:'4px' } }, 'Payment: Cash on Delivery (COD)'),
        ]),

        // Delivery details
        m('div.card.bg-base-100.shadow-sm', { style: { padding:'16px', marginBottom:'16px' } }, [
          m('div', { style: { fontWeight:'600', marginBottom:'12px' } }, 'Delivery Details'),

          m('label.form-control', { style: { marginBottom:'12px' } }, [
            m('div.label', m('span.label-text', 'Delivery Address')),
            m('input.input.input-bordered', {
              value: this.address,
              placeholder: 'e.g. Moi Ave, Westlands',
              oninput: (e) => { this.address = e.target.value; }
            }),
          ]),

          m('label.form-control', { style: { marginBottom:'12px' } }, [
            m('div.label', m('span.label-text', 'City')),
            m('input.input.input-bordered', {
              value: this.city,
              placeholder: 'e.g. Nairobi',
              oninput: (e) => { this.city = e.target.value; }
            }),
          ]),

          m('label.form-control', [
            m('div.label', m('span.label-text', 'Note (optional)')),
            m('textarea.textarea.textarea-bordered', {
              value: this.note,
              placeholder: 'Any special instructions...',
              rows: 2,
              oninput: (e) => { this.note = e.target.value; }
            }),
          ]),
        ]),
      ]),

      // Place order
      m('div', { style: { padding:'16px', borderTop:'1px solid #eee' } }, [
        m('button.btn.btn-primary.w-full', {
          disabled: !this.canSubmit || this.isSubmitting,
          onclick: () => {
            this.isSubmitting = true;
            setTimeout(() => {
              this.isSubmitting = false;
              Store.clearCart();
              Router.replace('order-confirmation', {});
            }, 800);
          }
        }, this.isSubmitting ? '\u23F3 Placing Order…' : 'Place Order \u00B7 ' + formatKES(total)),
      ]),
    ]);
  }
};

Router.registry['checkout'] = Checkout;
window.Checkout = Checkout;
