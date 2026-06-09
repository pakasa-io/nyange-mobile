// js/screens/orders/PendingPreview.js — operator: preview order before claiming

const PendingPreview = {
  oninit(vnode) {
    this.orderId = vnode.attrs.orderId
    this.order = ORDERS.find(o => o.id === this.orderId)
    this.showClaimConfirm = false
  },

  view(vnode) {
    const o = this.order;
    if (!o) return m('.screen', m(ErrorBanner, { message: 'Order not found' }));

    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%' } }, [
      m(TopBar, { title: 'Preview #' + o.id, onBack: () => Router.pop() }),

      m('div', { style: { flex:1, overflowY:'auto', padding:'16px' } }, [
        m(StatusBadge, { status: o.status }),

        // Items
        m('div.card.bg-base-100.shadow-sm', { style: { padding:'16px', marginTop:'12px', marginBottom:'16px' } }, [
          m('div', { style: { fontWeight:'600', marginBottom:'8px' } }, 'Order Items'),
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
            m('span', formatKES(o.total_minor)),
          ]),
        ]),

        // Address (still hidden until claimed — showing locality only)
        m('div.card.bg-base-100.shadow-sm', { style: { padding:'16px' } }, [
          m('div', { style: { fontWeight:'600', marginBottom:'4px' } }, 'Delivery Area'),
          m('div', { style: { fontSize:'14px', color:'#666' } }, 'Nairobi (full address visible after claim)'),
        ]),
      ]),

      // Claim button
      m('div', { style: { padding:'16px' } }, [
        m('button.btn.btn-primary.w-full', {
          disabled: o.status !== 'PENDING',
          onclick: () => { this.showClaimConfirm = true; }
        }, 'Claim Order'),
      ]),

      this.showClaimConfirm ? m(ConfirmDialog, {
        open: true,
        title: 'Claim Order?',
        body: 'Claim order #' + o.id + ' for your outlet? You will be responsible for preparing this order.',
        confirmLabel: 'Yes, Claim',
        cancelLabel: 'Cancel',
        onConfirm: () => {
          o.status = 'CLAIMED';
          this.showClaimConfirm = false;
          m.redraw();
        },
        onCancel: () => { this.showClaimConfirm = false; },
      }) : null,
    ]);
  }
};

Router.registry['pending-preview'] = PendingPreview;
window.PendingPreview = PendingPreview;
