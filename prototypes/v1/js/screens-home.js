window.App = window.App || {};

window.App.ScreensHome = (function() {
  var State = window.App.State;
  var Data = window.App.Data;
  var COPY = window.App.COPY;
  var Components = window.App.Components;
  var Layouts = window.App.Layouts;

  var TILE_DEFS = [
    { id: 'catalog',       label: COPY.home.tile.catalog,       route: '/catalog',              icon: '\uD83D\uDECD', roles: ['isCustomer', 'isOutletOperator', 'isCatalogAdmin'] },
    { id: 'my_orders',     label: COPY.home.tile.my_orders,     route: '/orders/my',            icon: '\uD83D\uDCCB', roles: ['isCustomer'] },
    { id: 'pending_pool',  label: COPY.home.tile.pending_pool,  route: '/orders/pool',          icon: '\uD83D\uDCE5', roles: ['isOutletOperator'] },
    { id: 'claimed_orders',label: COPY.home.tile.claimed_orders,route: '/orders/claimed',       icon: '\u2611',       roles: ['isOutletOperator'] },
    { id: 'task_queue',    label: COPY.home.tile.task_queue,    route: '/delivery/queue',       icon: '\uD83D\uDE9A', roles: ['isOutletOperator', 'isDeliveryAgent'] },
    { id: 'my_tasks',      label: COPY.home.tile.my_tasks,      route: '/delivery/my-tasks',    icon: '\uD83D\uDCE6', roles: ['isDeliveryAgent'] },
    { id: 'inventory',     label: COPY.home.tile.inventory,     route: '/inventory',            icon: '\uD83D\uDCE6', roles: ['isOutletOperator'] },
    { id: 'cash',          label: COPY.home.tile.cash,          route: '/cash/receipts',        icon: '\uD83D\uDCB0', roles: ['isOutletOperator', 'isCashSupervisor'] },
    { id: 'reports',       label: COPY.home.tile.reports,       route: '/cash/reports',         icon: '\uD83D\uDCCA', roles: ['isDeliveryAgent', 'isCashSupervisor'] },
    { id: 'notifications', label: COPY.home.tile.notifications, route: '/notifications',        icon: '\uD83D\uDD14', roles: [] },
    { id: 'profile',       label: COPY.home.tile.profile,       route: '/profile',              icon: '\uD83D\uDC64', roles: [] },
    { id: 'outlets',       label: 'Outlets',                    route: '/outlets',              icon: '\uD83C\uDFEA', roles: ['isOutletAdmin'] },
    { id: 'users',         label: 'User Management',            route: '/admin/users',          icon: '\uD83D\uDC65', roles: ['isPermissionAdmin'] },
    { id: 'catalog_admin', label: 'Manage Catalog',             route: '/admin/catalog/vendors',icon: '\uD83C\uDFF7', roles: ['isCatalogAdmin'] },
    { id: 'permissions',   label: 'Permissions',                route: '/admin/permissions',    icon: '\uD83D\uDD10', roles: ['isPermissionAdmin'] }
  ];

  function HomeDashboard() {
    var is_loading = true;
    var has_error = false;
    var error_msg = '';
    var user_greeting = '';
    var user_display_name = '';
    var user_phone = '';

    function loadData() {
      is_loading = true;
      has_error = false;
      error_msg = '';

      Promise.all([
        Data.apiStub('GET /me'),
        Data.apiStub('GET /authorization/effective-permissions')
      ]).then(function(results) {
        var meResult = results[0];

        if (meResult.status === 200) {
          user_display_name = meResult.data.display_name || '';
          user_phone = meResult.data.phone || '';
          user_greeting = COPY.home.greeting.replace('{name}', user_display_name);
        } else {
          has_error = true;
          error_msg = COPY.common.error.server;
        }

        is_loading = false;
        if (typeof m !== 'undefined') m.redraw();
      }).catch(function() {
        has_error = true;
        error_msg = COPY.common.error.network;
        is_loading = false;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    function getVisibleTiles() {
      var roles = State.getRoles();
      return TILE_DEFS.filter(function(t) {
        if (t.roles.length === 0) return true;
        for (var i = 0; i < t.roles.length; i++) {
          if (roles[t.roles[i]]) return true;
        }
        return false;
      });
    }

    function renderSkeletons() {
      var cards = [];
      for (var i = 0; i < 6; i++) {
        cards.push(m('div', { key: 'sk_' + i, class: 'skeleton-card' }));
      }
      return cards;
    }

    function renderTiles(tiles) {
      return tiles.map(function(tile) {
        return m('div', {
          key: tile.id,
          class: 'tile-card',
          onclick: function() { m.route.set(tile.route); }
        }, [
          m('span', { class: 'tile-icon' }, tile.icon),
          m('span', { class: 'tile-label' }, tile.label)
        ]);
      });
    }

    return {
      oninit: function() {
        loadData();
      },
      view: function() {
        var tiles = getVisibleTiles();

        return m(Layouts.DefaultMobileLayout, {
          header: [
            m('div', { class: 'vstack gap-xs' }, [
              m('div', { style: { fontSize: '20px', fontWeight: '700', color: '#172B4D' } },
                is_loading ? '' : user_greeting
              ),
              is_loading ? null : m('div', { style: { fontSize: '13px', color: '#5E6C84' } }, user_phone)
            ]),
            m(Layouts.RoleSwitcher)
          ],
          body: [
            has_error ? m(Components.ErrorBanner, {
              message: error_msg,
              retryAction: loadData,
              retryLabel: COPY.common.retry,
              dismissable: false
            }) : null,
            m('div', { class: 'tile-grid' },
              is_loading ? renderSkeletons() : renderTiles(tiles)
            )
          ],
          footer: m(Layouts.TabShell)
        });
      }
    };
  }

  return {
    HomeDashboard: HomeDashboard
  };
})();
