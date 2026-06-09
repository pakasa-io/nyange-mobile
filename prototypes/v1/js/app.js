window.App = window.App || {};
(function() {
  var ScreensAuth = window.App.ScreensAuth;
  var ScreensHome = window.App.ScreensHome;
  var ScreensCatalog = window.App.ScreensCatalog;
  var ScreensOrders = window.App.ScreensOrders;
  var ScreensOrdersOperator = window.App.ScreensOrdersOperator;
  var ScreensDelivery = window.App.ScreensDelivery;
  var ScreensSales = window.App.ScreensSales;
  var ScreensInventory = window.App.ScreensInventory;
  var ScreensCash = window.App.ScreensCash;
  var ScreensNotifications = window.App.ScreensNotifications;
  var ScreensProfile = window.App.ScreensProfile;
  var ScreensAdmin = window.App.ScreensAdmin;
  var State = window.App.State;
  var Layouts = window.App.Layouts;

  function isPublicPath() {
    var path = m.route.get();
    return path === '/login' || path.indexOf('/verify-otp') === 0;
  }

  function AuthGuard(component) {
    return {
      oninit: function() {
        if (!State.getAuthToken()) {
          m.route.set('/login');
        }
      },
      view: function(vnode) {
        if (!State.getAuthToken()) return null;
        return m(component, vnode.attrs);
      }
    };
  }

  var root = {
    view: function(vnode) {
      var authenticated = !!State.getAuthToken();
      var showChrome = authenticated && !isPublicPath();

      return m('div', { class: 'phone-frame' }, [
        m('div', { class: 'content-area', style: showChrome ? { paddingBottom: '88px' } : {} }, vnode.children),
        showChrome ? m(Layouts.TabShell) : null,
        showChrome ? m(Layouts.RoleSwitcher) : null
      ]);
    }
  };

  function route(component) {
    return {
      view: function(vnode) {
        return m(root, m(component, vnode.attrs));
      }
    };
  }

  var G = AuthGuard;

  var routeTable = {};

  // Auth (public)
  routeTable['/login'] = route(ScreensAuth.PhoneEntry);
  routeTable['/verify-otp'] = route(ScreensAuth.OTPVerification);

  // Home
  routeTable['/home'] = G(route(ScreensHome.HomeDashboard));

  // Catalog
  routeTable['/catalog'] = G(route(ScreensCatalog.CatalogProductList));
  routeTable['/catalog/:product_id'] = G(route(ScreensCatalog.ProductDetail));

  // Orders
  routeTable['/cart'] = G(route(ScreensOrders.Cart));
  routeTable['/checkout'] = G(route(ScreensOrders.Checkout));
  routeTable['/orders/my'] = G(route(ScreensOrders.MyOrders));
  routeTable['/orders/pool'] = G(route(ScreensOrdersOperator.PendingPool));
  routeTable['/orders/pool/:order_id'] = G(route(ScreensOrdersOperator.PendingPreview));
  routeTable['/orders/claimed'] = G(route(ScreensOrdersOperator.ClaimedList));
  routeTable['/orders/claimed/:order_id'] = G(route(ScreensOrdersOperator.ClaimedDetail));
  routeTable['/orders/:order_id/confirmed'] = G(route(ScreensOrders.OrderConfirmation));
  routeTable['/orders/:order_id'] = G(route({
    view: function(vnode) {
      var roles = State.getRoles();
      if (roles.isOutletOperator && !roles.isCustomer) {
        return m(ScreensOrdersOperator.ClaimedDetail, vnode.attrs);
      }
      return m(ScreensOrders.CustomerOrderDetail, vnode.attrs);
    }
  }));

  // Delivery
  routeTable['/delivery/queue'] = G(route(ScreensDelivery.TaskQueue));
  routeTable['/delivery/my-tasks'] = G(route(ScreensDelivery.MyTasks));
  routeTable['/delivery/tasks/:task_id'] = G(route(ScreensDelivery.TaskDetail));
  routeTable['/delivery/tasks/:task_id/pickup'] = G(route(ScreensDelivery.PickupConfirm));
  routeTable['/delivery/tasks/:task_id/complete'] = G(route(ScreensDelivery.DeliveryComplete));
  routeTable['/delivery/tasks/:task_id/fail'] = G(route(ScreensDelivery.DeliveryFailure));

  // Sales
  routeTable['/sales/walk-in'] = G(route(ScreensSales.WalkInSale));
  routeTable['/sales/:sale_id/confirmed'] = G(route(ScreensSales.WalkInConfirmation));
  routeTable['/sales/history'] = G(route(ScreensSales.WalkInHistory));

  // Inventory
  routeTable['/inventory'] = G(route(ScreensInventory.StockLevels));
  routeTable['/inventory/adjust'] = G(route(ScreensInventory.StockAdjustment));
  routeTable['/inventory/movements'] = G(route(ScreensInventory.MovementHistory));

  // Cash
  routeTable['/cash/receipts'] = G(route(ScreensCash.CashReceiptList));
  routeTable['/cash/ledger'] = G(route(ScreensCash.CashLedger));
  routeTable['/cash/reports'] = G(route(ScreensCash.CashReportsList));
  routeTable['/cash/reports/new'] = G(route(ScreensCash.CashReportNew));
  routeTable['/cash/reports/:report_id'] = G(route(ScreensCash.CashReportSubmitted));
  routeTable['/cash/reports/:report_id/accept'] = G(route(ScreensCash.CashReportAccept));
  routeTable['/cash/reconcile-empties'] = G(route(ScreensCash.ReconcileEmpties));

  // Notifications
  routeTable['/notifications'] = G(route(ScreensNotifications.NotificationsInbox));
  routeTable['/notifications/:notif_id'] = G(route(ScreensNotifications.NotificationDetail));

  // Profile
  routeTable['/profile'] = G(route(ScreensProfile.MyProfile));

  // Admin
  routeTable['/outlets'] = G(route(ScreensAdmin.OutletList));
  routeTable['/outlets/create'] = G(route(ScreensAdmin.OutletCreate));
  routeTable['/outlets/:outlet_id'] = G(route(ScreensAdmin.OutletDetail));
  routeTable['/admin/catalog/vendors'] = G(route(ScreensAdmin.CatalogVendors));
  routeTable['/admin/catalog/vendors/:vendor_id/edit'] = G(route(ScreensAdmin.CatalogVendorEdit));
  routeTable['/admin/catalog/products'] = G(route(ScreensAdmin.CatalogProducts));
  routeTable['/admin/catalog/products/:product_id/edit'] = G(route(ScreensAdmin.CatalogProductEdit));
  routeTable['/admin/users'] = G(route(ScreensAdmin.UserLookup));
  routeTable['/admin/users/:user_id'] = G(route(ScreensAdmin.UserDetail));
  routeTable['/admin/permissions'] = G(route(ScreensAdmin.PermissionGrants));
  routeTable['/admin/permissions/grant'] = G(route(ScreensAdmin.GrantPermission));
  routeTable['/admin/permissions/effective/:user_id'] = G(route(ScreensAdmin.EffectivePermissions));

  m.route(document.getElementById('app'), '/login', routeTable);
})();
