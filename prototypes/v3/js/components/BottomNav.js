// js/components/BottomNav.js — permission-gated tab bar

const BottomNav = {
  getTabs() {
    const g = Store.session.grants;
    const allTabs = [];

    // Catalog — always
    allTabs.push({ id:'catalog', label:'Shop', icon:'\uD83D\uDED2', show: true });

    // My Orders — customer
    allTabs.push({ id:'my-orders', label:'Orders', icon:'\uD83D\uDCE6', show: g.includes('orders.create') });

    // Pending Pool — operator
    allTabs.push({ id:'pending-pool', label:'Orders', icon:'\uD83D\uDCCB', show: g.includes('orders.pool.read') });

    // Claimed Orders — operator
    allTabs.push({ id:'claimed-orders', label:'Claimed', icon:'\u2705', show: g.includes('orders.mark_ready') });

    // Task Queue — delivery
    allTabs.push({ id:'task-queue', label:'Tasks', icon:'\uD83D\uDE9A', show: g.includes('fulfillment.ready.read') });

    // Inventory — operator
    allTabs.push({ id:'inventory', label:'Inventory', icon:'\uD83D\uDCCA', show: g.includes('inventory.read') });

    // Cash
    const cashGrants = ['cash.walkin_sale.create','cash.report.submit','cash.report.accept'];
    allTabs.push({ id:'cash', label:'Cash', icon:'\uD83D\uDCB5', show: cashGrants.some(cg => g.includes(cg)) });

    // Admin
    const adminGrants = ['outlets.create','catalog.vendor.create','identity.permission.grant'];
    allTabs.push({ id:'admin', label:'Admin', icon:'\u2699\uFE0F', show: adminGrants.some(ag => g.includes(ag)) });

    // Notifications
    const hasNotify = g.includes('notifications.read');
    allTabs.push({ id:'notifications', label:'Alerts', icon:'\uD83D\uDD14', show: hasNotify, badge: Store.notificationCount });

    // Profile — always
    allTabs.push({ id:'profile', label:'Profile', icon:'\uD83D\uDC64', show: true });

    // Filter visible and limit to 5
    let visible = allTabs.filter(t => t.show);

    // Priority: if customer grants present, prioritize customer tabs
    // If staff grants present, prioritize staff tabs
    const isCustomer = g.includes('orders.create');
    const isStaff = g.some(x => x.startsWith('orders.pool') || x.startsWith('fulfillment') || x.startsWith('cash') || x.startsWith('outlets') || x.startsWith('catalog.') || x.startsWith('identity.permission'));

    if (visible.length > 5) {
      if (isCustomer) {
        visible = visible.filter(t => ['catalog','my-orders','notifications','profile'].includes(t.id));
      }
      visible = visible.slice(0, 5);
    }

    return visible;
  },

  view(vnode) {
    const tabs = this.getTabs();
    if (tabs.length === 0) return null;

    return m('.bottom-nav',
      tabs.map(tab => {
        const isActive = Router.activeTab === tab.id;
        return m('button.nav-tab' + (isActive ? '.active' : '') + (tab.badge ? '.nav-badge' : ''),
          {
            onclick: () => Router.setTab(tab.id),
          },
          [
            tab.badge
              ? m('span', { style: { position:'relative', display:'inline-block' } }, [
                  m('span.nav-icon', tab.icon),
                  tab.badge > 0 ? m('span.badge-count.badge.badge-error', { style: { position:'absolute', top:'-6px', right:'-10px', fontSize:'10px', minWidth:'16px', height:'16px', padding:'0 3px' } }, tab.badge > 99 ? '99+' : String(tab.badge)) : null,
                ])
              : m('span.nav-icon', tab.icon),
            m('span', tab.label),
          ]
        );
      })
    );
  }
};

window.BottomNav = BottomNav;
