var BottomNav = {
  getTabs: function() {
    var tabs = [];
    if (Store.hasAny(['orders.create'])) {
      tabs.push({ id: 'catalog', label: 'Shop', icon: 'basket', screen: 'catalog' });
    }
    if (Store.has('orders.create')) {
      tabs.push({ id: 'my-orders', label: 'Orders', icon: 'box', screen: 'my-orders' });
    }
    if (Store.has('orders.pool.read')) {
      tabs.push({ id: 'pending-pool', label: 'Pending', icon: 'clipboard', screen: 'pending-pool' });
    }
    if (Store.has('orders.mark_ready')) {
      tabs.push({ id: 'claimed', label: 'Claimed', icon: 'check-circle', screen: 'claimed' });
    }
    if (Store.has('fulfillment.ready.read')) {
      tabs.push({ id: 'my-tasks', label: 'Tasks', icon: 'truck', screen: 'my-tasks' });
    }
    if (Store.has('fulfillment.ready.read')) {
      tabs.push({ id: 'task-queue', label: 'Queue', icon: 'list', screen: 'task-queue' });
    }
    if (Store.has('inventory.read')) {
      tabs.push({ id: 'inventory', label: 'Stock', icon: 'chart-bar', screen: 'inventory' });
    }
    if (Store.hasAny(['cash.walkin_sale.create', 'cash.report.submit', 'cash.report.accept'])) {
      var cashScreen = Store.has('cash.walkin_sale.create') ? 'cash-receipts' : 'cash-reports';
      tabs.push({ id: 'cash', label: 'Cash', icon: 'banknotes', screen: cashScreen });
    }
    if (Store.hasAny(['outlets.create', 'catalog.vendor.create', 'identity.permission.grant'])) {
      tabs.push({ id: 'admin', label: 'Admin', icon: 'cog-6-tooth', screen: 'admin' });
    }
    if (Store.has('notifications.read')) {
      tabs.push({ id: 'notifications', label: 'Alerts', icon: 'bell', screen: 'notifications', badge: Store.getNotificationCount() });
    }
    tabs.push({ id: 'profile', label: 'Profile', icon: 'user', screen: 'profile' });
    return tabs.slice(0, 5);
  },

  view: function() {
    var tabs = BottomNav.getTabs();
    var active = Router.getActiveTab();
    return m('.bottom-nav', tabs.map(function(t) {
      return m('.bottom-nav-item' + (active === t.id ? ' active' : ''), {
        'class': t.badge ? 'bottom-nav-badge' : '',
        'data-badge': t.badge || '',
        onclick: function() { setTabRoot(t); }
      }, [
        m('wa-icon', { name: t.icon }),
        m('span', t.label)
      ]);
    }));

    function setTabRoot(tab) {
      Router.setTab(tab.id, tab.screen);
    }
  }
};
