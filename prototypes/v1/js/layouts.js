window.App = window.App || {};

window.App.Layouts = (function() {
  var COPY = window.App.COPY;
  var State = window.App.State;
  var Components = window.App.Components;

  function DefaultMobileLayout() {
    return {
      view: function(vnode) {
        return m('div', { class: 'screen-area' }, [
          m('div', { class: 'scroll-view', style: { padding: '16px 16px 0' } }, [
            vnode.attrs.header ? m('div', { class: 'vstack gap-sm' }, vnode.attrs.header) : null,
            vnode.attrs.body ? m('div', { class: 'vstack gap-md', style: { marginTop: (vnode.attrs.header ? '16px' : '0') } }, vnode.attrs.body) : null
          ]),
          vnode.attrs.footer ? m('div', { class: 'sticky-footer' }, vnode.attrs.footer) : null,
          vnode.attrs.overlay || null
        ]);
      }
    };
  }

  var TAB_ICONS = {
    catalog: '\uD83D\uDECD',
    orders: '\uD83D\uDCCB',
    pool: '\uD83D\uDCE5',
    claimed: '\uD83D\uDCCB',
    tasks: '\uD83D\uDE9A',
    stock: '\uD83D\uDCE6',
    cash: '\uD83D\uDCB0',
    reports: '\uD83D\uDCCA',
    inbox: '\uD83D\uDD14',
    profile: '\uD83D\uDC64',
    outlets: '\uD83C\uDFEA',
    users: '\uD83D\uDC65',
    catalog_admin: '\uD83C\uDFF7',
    permissions: '\uD83D\uDD10'
  };

  function TabShell() {
    var roles = State.getRoles();
    var current = m.route.get();

    function activeTab() {
      if (current.indexOf('/catalog') === 0 && current.indexOf('/admin/catalog') !== 0) return 'catalog';
      if (current.indexOf('/orders/my') === 0) return 'orders';
      if (current.indexOf('/orders/pool') === 0) return 'pool';
      if (current.indexOf('/orders/claimed') === 0) return 'claimed';
      if (current.indexOf('/delivery') === 0) return 'tasks';
      if (current.indexOf('/inventory') === 0) return 'stock';
      if (current.indexOf('/cash') === 0) return 'cash';
      if (current.indexOf('/notifications') === 0) return 'inbox';
      if (current.indexOf('/profile') === 0) return 'profile';
      if (current.indexOf('/outlets') === 0) return 'outlets';
      if (current.indexOf('/admin/users') === 0) return 'users';
      if (current.indexOf('/admin/catalog') === 0) return 'catalog_admin';
      if (current.indexOf('/admin/permissions') === 0) return 'permissions';
      return null;
    }

    var tabs = [];
    if (roles.isCustomer || roles.isCatalogAdmin || roles.isOutletOperator) tabs.push({ id: 'catalog', label: 'Products', icon: TAB_ICONS.catalog, route: '/catalog' });
    if (roles.isCustomer) tabs.push({ id: 'orders', label: 'Orders', icon: TAB_ICONS.orders, route: '/orders/my' });
    if (roles.isOutletOperator) tabs.push({ id: 'pool', label: 'Pending', icon: TAB_ICONS.pool, route: '/orders/pool' });
    if (roles.isOutletOperator) tabs.push({ id: 'claimed', label: 'Claimed', icon: TAB_ICONS.claimed, route: '/orders/claimed' });
    if (roles.isDeliveryAgent) tabs.push({ id: 'tasks', label: 'Tasks', icon: TAB_ICONS.tasks, route: '/delivery/queue' });
    if (roles.isOutletOperator) tabs.push({ id: 'stock', label: 'Stock', icon: TAB_ICONS.stock, route: '/inventory' });
    if (roles.isOutletOperator || roles.isCashSupervisor) tabs.push({ id: 'cash', label: 'Cash', icon: TAB_ICONS.cash, route: '/cash/receipts' });
    if (roles.isDeliveryAgent || roles.isCashSupervisor) tabs.push({ id: 'reports', label: 'Reports', icon: TAB_ICONS.reports, route: '/cash/reports' });
    tabs.push({ id: 'inbox', label: 'Inbox', icon: TAB_ICONS.inbox, route: '/notifications' });
    tabs.push({ id: 'profile', label: 'Profile', icon: TAB_ICONS.profile, route: '/profile' });
    if (roles.isOutletAdmin) tabs.push({ id: 'outlets', label: 'Outlets', icon: TAB_ICONS.outlets, route: '/outlets' });
    if (roles.isPermissionAdmin) tabs.push({ id: 'users', label: 'Users', icon: TAB_ICONS.users, route: '/admin/users' });
    if (roles.isCatalogAdmin && !roles.isCustomer) tabs.push({ id: 'catalog_admin', label: 'Catalog', icon: TAB_ICONS.catalog_admin, route: '/admin/catalog/vendors' });

    var active = activeTab();

    return {
      view: function() {
        return m('div', { class: 'tab-bar' },
          tabs.map(function(t) {
            return m('div', {
              key: t.id,
              class: 'tab-item' + (active === t.id ? ' active' : ''),
              onclick: function() { m.route.set(t.route); }
            }, [
              m('span', { class: 'tab-icon' }, t.icon),
              m('span', { class: 'tab-label' }, t.label)
            ]);
          })
        );
      }
    };
  }

  function RoleSwitcher() {
    var options = State.getRoleSwitcherOptions();
    var current = State.getActiveRole();
    return { view: function() {
      return m('div', { class: 'role-switcher' }, [
        m('select', {
          value: current,
          onchange: function(e) { State.switchRole(e.target.value); }
        }, options.map(function(o) { return m('option', { value: o.value }, o.label); }))
      ]);
    } };
  }

  return {
    DefaultMobileLayout: DefaultMobileLayout,
    TabShell: TabShell,
    RoleSwitcher: RoleSwitcher
  };
})();
