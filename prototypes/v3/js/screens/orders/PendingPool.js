// js/screens/orders/PendingPool.js — operator: list unclaimed orders (no PII)

const PendingPool = {
  oninit(vnode) {
    this.isLoading = true
    this.orders = []
    this.load()
  },

  load() {
    this.isLoading = true
    m.redraw()
    setTimeout(() => {
      this.orders = ORDERS.filter(o => o.status === 'PENDING')
      this.isLoading = false
      m.redraw()
    }, 400)
  },

  view(vnode) {
    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%' } }, [
      m(TopBar, { title: 'Pending Orders' }),

      m('div', { style: { flex:1, overflowY:'auto', padding:'16px' } }, [
        this.isLoading
          ? m(SkeletonList)
          : this.orders.length === 0
            ? m(EmptyState, { icon: '\uD83D\uDCCB', title: 'No pending orders', body: 'New customer orders will appear here' })
            : this.orders.map(order =>
                m('div.card.bg-base-100.shadow-sm', {
                  style: { padding:'12px', marginBottom:'8px', cursor:'pointer' },
                  onclick: () => Router.push('pending-preview', { orderId: order.id })
                }, [
                  m('div', { style: { display:'flex', justifyContent:'space-between', alignItems:'flex-start' } }, [
                    m('div', [
                      m('div', { style: { fontWeight:'600' } }, '#' + order.id),
                      m('div', { style: { fontSize:'13px', color:'#666' } }, formatKES(order.total_minor)),
                      m('div', { style: { fontSize:'12px', color:'#999' } }, order.items.length + ' item(s)'),
                    ]),
                    m(StatusBadge, { status: order.status }),
                  ]),
                  m('div', { style: { fontSize:'12px', color:'#999', marginTop:'4px' } }, 'Address hidden until claimed'),
                ])
              ),
      ]),
    ]);
  }
};

Router.registry['pending-pool'] = PendingPool;
window.PendingPool = PendingPool;
