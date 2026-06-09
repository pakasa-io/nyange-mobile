// js/screens/orders/ClaimedDetail.js — operator: claimed order detail with actions

const ClaimedDetail = {
  oninit(vnode) {
    this.orderId = vnode.attrs.orderId
    this.order = ORDERS.find(o => o.id === this.orderId)
    this.showMarkReady = false
    this.showCancelClaim = false
  },

  view(vnode) {
    const o = this.order;
    if (!o) return m('.screen', m(ErrorBanner, { message: 'Order not found' }));

    const canMarkReady = o.status === 'CLAIMED';
    const canCancelClaim = ['CLAIMED', 'READY_FOR_PICKUP'].includes(o.status);

    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%' } }, [
      m(TopBar, { title: 'Order #' + o.id, onBack: () => Router.pop() }),

      m('div', { style: { flex:1, overflowY:'auto', padding:'16px' } }, [
        m('div', { style: { display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'16px' } }, [
          m('div', { style: { fontWeight:'600', fontSize:'16px' } }, 'Status'),
          m(StatusBadge, { status: o.status }),
        ]),

        // Customer info (full address visible)
        m('div.card.bg-base-100.shadow-sm', { style: { padding:'16px', marginBottom:'16px' } }, [
          m('div', { style: { fontWeight:'600', marginBottom:'8px' } }, 'Customer'),
          m('div', { style: { fontSize:'14px' } }, o.customer_name),
          m('div', { style: { fontSize:'14px', color:'#666' } }, o.phone),
          m('div', { style: { fontSize:'14px', color:'#666' } }, o.address),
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
            m('span', formatKES(o.total_minor)),
          ]),
        ]),

        // Actions
        m('div', { style: { display:'flex', flexDirection:'column', gap:'8px' } }, [
          canMarkReady ? m('button.btn.btn-primary', {
            onclick: () => { this.showMarkReady = true; }
          }, '\u2705 Mark Ready for Pickup') : null,
          canCancelClaim ? m('button.btn.btn-outline.btn-error', {
            onclick: () => { this.showCancelClaim = true; }
          }, 'Cancel Claim') : null,
        ]),
      ]),

      // Mark ready dialog
      this.showMarkReady ? m(ConfirmDialog, {
        open: true,
        title: 'Mark Ready?',
        body: 'Mark order #' + o.id + ' as ready for pickup? This will notify the delivery agent.',
        confirmLabel: 'Mark Ready',
        cancelLabel: 'Cancel',
        onConfirm: () => {
          o.status = 'READY_FOR_PICKUP';
          this.showMarkReady = false;
        },
        onCancel: () => { this.showMarkReady = false; },
      }) : null,

      // Cancel claim dialog
      this.showCancelClaim ? m(ConfirmDialog, {
        open: true,
        title: 'Cancel Claim?',
        body: 'Release order #' + o.id + ' back to the pending pool?',
        confirmLabel: 'Release',
        cancelLabel: 'Keep',
        destructive: true,
        onConfirm: () => {
          o.status = 'PENDING';
          this.showCancelClaim = false;
          Router.pop();
        },
        onCancel: () => { this.showCancelClaim = false; },
      }) : null,
    ]);
  }
};

Router.registry['claimed-detail'] = ClaimedDetail;
window.ClaimedDetail = ClaimedDetail;
