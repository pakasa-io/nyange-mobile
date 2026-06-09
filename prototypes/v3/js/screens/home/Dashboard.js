// js/screens/home/Dashboard.js — home dashboard

const HomeDashboard = {
  oninit(vnode) {
    this.recentOrders = []
    this.notifications = []
    this.isLoading = false
  },

  view(vnode) {
    const isCustomer = Store.has('orders.create');
    const isOperator = Store.has('orders.pool.read');
    const isDelivery = Store.has('fulfillment.ready.read');

    // Recent orders from mock data
    const recent = ORDERS.slice(0, 3);

    return m('.screen', { style: { padding:'16px', background:'#f8f8f8', minHeight:'100%' } }, [
      // Welcome header
      m('div.card.bg-base-100.shadow-sm', { style: { padding:'20px', marginBottom:'16px' } }, [
        m('div', { style: { fontSize:'14px', color:'#666' } }, 'Welcome back,'),
        m('div', { style: { fontSize:'20px', fontWeight:'600', marginTop:'4px' } }, Store.session.displayName),
        Store.session.grants.length > 0
          ? m('div', { style: { marginTop:'8px', display:'flex', flexWrap:'wrap', gap:'4px' } },
              Store.session.grants.slice(0, 4).map(g =>
                m('span.badge.badge-sm.badge-outline', { style: { fontSize:'10px' } }, g.replace(/\./g, ' '))
              ),
              Store.session.grants.length > 4
                ? m('span.badge.badge-sm', { style: { fontSize:'10px' } }, '+' + (Store.session.grants.length - 4) + ' more')
                : null
            )
          : m('div.alert.alert-warning', { style: { marginTop:'8px', fontSize:'13px' } }, 'No role selected. Use the \u2699 Dev Panel to pick a role.'),
      ]),

      // Quick actions
      m('div', { style: { marginBottom:'16px' } }, [
        m('div', { style: { fontSize:'16px', fontWeight:'600', marginBottom:'8px' } }, 'Quick Actions'),

        m('div', { style: { display:'grid', gridTemplateColumns:'1fr 1fr', gap:'8px' } }, [
          // Customer quick actions
          isCustomer ? m('button.btn.btn-outline.btn-primary.btn-sm', { onclick: () => Router.setTab('catalog') }, '\uD83D\uDED2 Browse Catalog') : null,
          isCustomer ? m('button.btn.btn-outline.btn-sm', { onclick: () => Router.setTab('my-orders') }, '\uD83D\uDCE6 My Orders') : null,

          // Operator quick actions
          isOperator ? m('button.btn.btn-outline.btn-primary.btn-sm', { onclick: () => Router.setTab('pending-pool') }, '\uD83D\uDCCB Pending Orders') : null,
          isOperator ? m('button.btn.btn-outline.btn-sm', { onclick: () => Router.setTab('inventory') }, '\uD83D\uDCCA Inventory') : null,

          // Delivery quick actions
          isDelivery ? m('button.btn.btn-outline.btn-primary.btn-sm', { onclick: () => Router.setTab('task-queue') }, '\uD83D\uDE9A Task Queue') : null,
          isDelivery ? m('button.btn.btn-outline.btn-sm', { onclick: () => Router.setTab('cash') }, '\uD83D\uDCB5 Cash Report') : null,
        ]),
      ]),

      // Recent orders
      m('div', { style: { marginBottom:'16px' } }, [
        m('div', { style: { fontSize:'16px', fontWeight:'600', marginBottom:'8px' } }, 'Recent Orders'),
        recent.length === 0
          ? m('div', { style: { color:'#999', fontSize:'14px', padding:'16px', textAlign:'center' } }, 'No recent orders')
          : recent.map(order =>
              m('div.card.bg-base-100.shadow-sm', {
                style: { padding:'12px', marginBottom:'8px', cursor:'pointer' },
                onclick: () => {
                  if (isCustomer) Router.push('customer-order-detail', { orderId: order.id });
                  else if (isOperator) Router.push('claimed-detail', { orderId: order.id });
                }
              }, [
                m('div', { style: { display:'flex', justifyContent:'space-between', alignItems:'center' } }, [
                  m('div', [
                    m('div', { style: { fontWeight:'500' } }, '#' + order.id),
                    m('div', { style: { fontSize:'13px', color:'#666' } }, order.customer_name + ' \u00B7 ' + formatKES(order.total_minor)),
                  ]),
                  m(StatusBadge, { status: order.status }),
                ]),
              ])
            ),
      ]),

      // Notifications preview
      m('div', [
        m('div', { style: { fontSize:'16px', fontWeight:'600', marginBottom:'8px' } }, 'Notifications'),
        NOTIFICATIONS.slice(0, 2).map(n =>
          m('div.card.bg-base-100.shadow-sm', { style: { padding:'12px', marginBottom:'8px' } }, [
            m('div', { style: { display:'flex', gap:'8px', alignItems:'flex-start' } }, [
              n.read ? null : m('span.badge.badge-error.badge-xs', { style: { marginTop:'4px' } }),
              m('div', [
                m('div', { style: { fontWeight:'500', fontSize:'14px' } }, n.title),
                m('div', { style: { fontSize:'12px', color:'#666' } }, n.body),
              ]),
            ]),
          ])
        ),
        Store.has('notifications.read')
          ? m('button.btn.btn-ghost.btn-sm', { onclick: () => Router.setTab('notifications') }, 'View all \u2192')
          : null,
      ]),
    ]);
  }
};

Router.registry['home'] = HomeDashboard;
window.HomeDashboard = HomeDashboard;
