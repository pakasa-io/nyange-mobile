// js/screens/orders/CustomerDetail.js — customer order detail view

const CustomerOrderDetail = {
  oninit(vnode) {
    this.orderId = vnode.attrs.orderId
    this.order = ORDERS.find(o => o.id === this.orderId)
    this.showCancel = false
  },

  get isCancellable() {
    return this.order && ['PENDING', 'CLAIMED', 'READY_FOR_PICKUP'].includes(this.order.status);
  },

  view(vnode) {
    const o = this.order;
    if (!o) return m('.screen', m(ErrorBanner, { message: 'Order not found' }));

    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%' } }, [
      m(TopBar, { title: 'Order #' + o.id, onBack: () => Router.pop() }),

      m('div', { style: { flex:1, overflowY:'auto', padding:'16px' } }, [
        // Status
        m('div', { style: { display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'16px' } }, [
          m('div', { style: { fontWeight:'600', fontSize:'16px' } }, 'Status'),
          m(StatusBadge, { status: o.status }),
        ]),

        // Items
        m('div.card.bg-base-100.shadow-sm', { style: { padding:'16px', marginBottom:'16px' } }, [
          m('div', { style: { fontWeight:'600', marginBottom:'8px' } }, 'Items'),
          ...o.items.map((item, i) => {
            const p = getProduct(item.product_id);
            return m('div', { style: { display:'flex', justifyContent:'space-between', padding:'4px 0', fontSize:'14px' } }, [
              m('span', (p ? p.name : 'Product') + ' \u00D7 ' + item.qty),
              m('span', p ? formatKES(p.price_minor * item.qty) : ''),
            ]);
          }),
          m('div.divider', { style: { margin:'8px 0' } }),
          m('div', { style: { display:'flex', justifyContent:'space-between', fontWeight:'700' } }, [
            m('span', 'Total'),
            m('span', { style: { color:'var(--color-primary, #6750A4)' } }, formatKES(o.total_minor)),
          ]),
        ]),

        // Delivery info
        m('div.card.bg-base-100.shadow-sm', { style: { padding:'16px', marginBottom:'16px' } }, [
          m('div', { style: { fontWeight:'600', marginBottom:'8px' } }, 'Delivery'),
          m('div', { style: { fontSize:'14px' } }, o.address),
          m('div', { style: { fontSize:'12px', color:'#666' } }, 'Cash on Delivery'),
        ]),

        // Cancel button
        this.isCancellable ? m('div', { style: { marginBottom:'16px' } }, [
          m('button.btn.btn-outline.btn-error.btn-sm', {
            onclick: () => { this.showCancel = true; }
          }, 'Cancel Order'),
        ]) : null,
      ]),

      // Cancel confirmation
      this.showCancel ? m(ConfirmDialog, {
        open: true,
        title: 'Cancel Order?',
        body: 'This action cannot be undone. Your order #' + o.id + ' will be cancelled.',
        confirmLabel: 'Yes, Cancel',
        cancelLabel: 'Keep Order',
        destructive: true,
        onConfirm: () => {
          o.status = 'CUSTOMER_CANCELLED';
          this.showCancel = false;
        },
        onCancel: () => { this.showCancel = false; },
      }) : null,
    ]);
  }
};

Router.registry['customer-order-detail'] = CustomerOrderDetail;
window.CustomerOrderDetail = CustomerOrderDetail;
