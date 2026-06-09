// js/screens/orders/ClaimedList.js — operator: claimed orders

const ClaimedList = {
  oninit(vnode) {
    this.isLoading = true
    this.orders = []
    this.load()
  },

  load() {
    this.isLoading = true
    m.redraw()
    setTimeout(() => {
      this.orders = ORDERS.filter(o => ['CLAIMED', 'READY_FOR_PICKUP'].includes(o.status))
      this.isLoading = false
      m.redraw()
    }, 400)
  },

  view(vnode) {
    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%' } }, [
      m(TopBar, { title: 'Claimed Orders' }),

      m('div', { style: { flex:1, overflowY:'auto', padding:'16px' } }, [
        this.isLoading
          ? m(SkeletonList)
          : this.orders.length === 0
            ? m(EmptyState, { icon: '\u2705', title: 'No claimed orders', body: 'Claim orders from the pending pool' })
            : this.orders.map(order =>
                m('div.card.bg-base-100.shadow-sm', {
                  style: { padding:'12px', marginBottom:'8px', cursor:'pointer' },
                  onclick: () => Router.push('claimed-detail', { orderId: order.id })
                }, [
                  m('div', { style: { display:'flex', justifyContent:'space-between', alignItems:'flex-start' } }, [
                    m('div', [
                      m('div', { style: { fontWeight:'600' } }, '#' + order.id),
                      m('div', { style: { fontSize:'13px', color:'#666' } }, order.customer_name),
                      m('div', { style: { fontSize:'13px' } }, formatKES(order.total_minor)),
                    ]),
                    m(StatusBadge, { status: order.status }),
                  ]),
                  m('div', { style: { fontSize:'12px', color:'#999', marginTop:'4px' } }, order.address),
                ])
              ),
      ]),
    ]);
  }
};

Router.registry['claimed-list'] = ClaimedList;
window.ClaimedList = ClaimedList;
