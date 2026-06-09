// js/screens/orders/MyOrders.js — customer's order list

const MyOrders = {
  oninit(vnode) {
    this.isLoading = true
    this.orders = []
    this.load()
  },

  load() {
    this.isLoading = true
    m.redraw()
    setTimeout(() => {
      this.orders = [...ORDERS]
      this.isLoading = false
      m.redraw()
    }, 400)
  },

  view(vnode) {
    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%' } }, [
      m(TopBar, { title: 'My Orders' }),

      m('div', { style: { flex:1, overflowY:'auto', padding:'16px' } }, [
        this.isLoading
          ? m(SkeletonList)
          : this.orders.length === 0
            ? m(EmptyState, { icon: '\uD83D\uDCE6', title: 'No orders yet', body: 'Place your first order from the catalog', actionLabel: 'Browse Catalog', onAction: () => Router.setTab('catalog') })
            : this.orders.map(order =>
                m('div.card.bg-base-100.shadow-sm', {
                  style: { padding:'12px', marginBottom:'8px', cursor:'pointer' },
                  onclick: () => Router.push('customer-order-detail', { orderId: order.id })
                }, [
                  m('div', { style: { display:'flex', justifyContent:'space-between', alignItems:'flex-start' } }, [
                    m('div', [
                      m('div', { style: { fontWeight:'600' } }, '#' + order.id),
                      m('div', { style: { fontSize:'13px', color:'#666' } }, formatKES(order.total_minor)),
                      m('div', { style: { fontSize:'12px', color:'#999' } }, order.items.length + ' item(s)'),
                    ]),
                    m(StatusBadge, { status: order.status }),
                  ]),
                ])
              ),
      ]),
    ]);
  }
};

Router.registry['my-orders'] = MyOrders;
window.MyOrders = MyOrders;
