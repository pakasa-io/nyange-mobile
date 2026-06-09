var HomeDashboard = {
  oninit: function() {
    this.isLoading = true;
    this.tiles = [];
    var self = this;
    setTimeout(function() {
      self.isLoading = false;
      self.buildTiles();
      self.determineInitialTab();
      m.redraw();
    }, 400);
  },
  buildTiles: function() {
    this.tiles = [];
    if (Store.has('orders.create') && !Store.hasAny(['orders.pool.read','fulfillment.ready.read','cash.report.accept','outlets.create','catalog.vendor.create','identity.permission.grant'])) {
      this.tiles.push({ icon: 'basket', label: 'Catalog', action: function() { Router.setTab('catalog', 'catalog'); } });
      this.tiles.push({ icon: 'box', label: 'My Orders', action: function() { Router.setTab('my-orders', 'my-orders'); } });
    }
    if (Store.has('orders.pool.read')) {
      this.tiles.push({ icon: 'clipboard', label: 'Pending Orders', action: function() { Router.setTab('pending-pool', 'pending-pool'); } });
      this.tiles.push({ icon: 'check-circle', label: 'Claimed Orders', action: function() { Router.setTab('claimed', 'claimed'); } });
      this.tiles.push({ icon: 'chart-bar', label: 'Inventory', action: function() { Router.push('inventory'); } });
      this.tiles.push({ icon: 'banknotes', label: 'Cash Receipts', action: function() { Router.push('cash-receipts'); } });
    }
    if (Store.has('fulfillment.ready.read') && Store.has('fulfillment.task.pickup')) {
      this.tiles.push({ icon: 'truck', label: 'My Tasks', action: function() { Router.setTab('my-tasks', 'my-tasks'); } });
      this.tiles.push({ icon: 'list', label: 'Task Queue', action: function() { Router.setTab('task-queue', 'task-queue'); } });
      this.tiles.push({ icon: 'banknotes', label: 'Cash Reports', action: function() { Router.push('cash-reports'); } });
    }
    if (Store.has('cash.report.accept')) {
      this.tiles.push({ icon: 'clipboard', label: 'Reports', action: function() { Router.push('cash-reports'); } });
      this.tiles.push({ icon: 'banknotes', label: 'Ledger', action: function() { Router.push('cash-ledger'); } });
    }
    if (Store.has('catalog.vendor.create')) {
      this.tiles.push({ icon: 'tag', label: 'Vendors', action: function() { Router.push('admin-catalog-vendors'); } });
      this.tiles.push({ icon: 'basket', label: 'Products', action: function() { Router.push('admin-catalog-products'); } });
    }
    if (Store.has('outlets.create')) {
      this.tiles.push({ icon: 'store', label: 'Outlets', action: function() { Router.push('admin-outlets'); } });
    }
    if (Store.has('identity.permission.grant')) {
      this.tiles.push({ icon: 'search', label: 'User Lookup', action: function() { Router.push('admin-user-lookup'); } });
      this.tiles.push({ icon: 'key', label: 'Grants', action: function() { Router.push('admin-permission-grants'); } });
    }
    if (Store.has('notifications.read')) {
       this.tiles.push({ icon: 'bell', label: 'Notifications', badge: Store.getNotificationCount(), action: function() { Router.push('notifications'); } });
    }
    this.tiles.push({ icon: 'user', label: 'Profile', action: function() { Router.push('profile'); } });
  },
  determineInitialTab: function() {
    if (Store.has('orders.create') && !Store.hasAny(['orders.pool.read','fulfillment.ready.read','cash.report.accept','outlets.create','catalog.vendor.create','identity.permission.grant'])) {
      Router.setTab('catalog', 'catalog');
    } else if (Store.has('orders.pool.read')) {
      Router.setTab('pending-pool', 'pending-pool');
    } else if (Store.has('fulfillment.ready.read') && Store.has('fulfillment.task.pickup')) {
      Router.setTab('my-tasks', 'my-tasks');
    } else if (Store.has('cash.report.accept')) {
      Router.setTab('cash', 'cash-reports');
    } else if (Store.has('catalog.vendor.create')) {
      Router.setTab('admin', 'admin-catalog-vendors');
    } else if (Store.has('outlets.create')) {
      Router.setTab('admin', 'admin-outlets');
    } else if (Store.has('identity.permission.grant')) {
      Router.setTab('admin', 'admin-user-lookup');
    }
  },
  view: function() {
    var self = this;
    return m('.screen', [
      m(TopBar, { hideBack: true }),
      m('.screen-body', [
        m('div', { style: { padding: '16px' } }, [
          m('h2', { style: { margin: '0 0 4px', fontSize: '22px' } }, 'Hello, ' + (Store.session.displayName || 'User')),
          m('p', { style: { margin: 0, color: '#666', fontSize: '14px' } }, 'Welcome back')
        ]),
        self.isLoading
          ? m('div', { style: { padding: '16px' } }, [
              m('.skeleton-row'), m('.skeleton-row'), m('.skeleton-row'), m('.skeleton-row')
            ])
          : m('.dashboard-grid', self.tiles.map(function(tile) {
              return m('.dashboard-tile', { onclick: tile.action }, [
                m('wa-icon', { name: tile.icon }),
                m('.tile-label', tile.label),
                tile.badge > 0 ? m('span.status-badge.PENDING', { style: { alignSelf: 'flex-start' } }, tile.badge) : null
              ]);
            }))
      ])
    ]);
  }
};
