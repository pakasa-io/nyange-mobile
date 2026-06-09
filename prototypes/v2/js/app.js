var App = {
  getScreenComponent: function(id) {
    var map = {
      'home': HomeDashboard,
      'phone-entry': PhoneEntry,
      'otp-verify': OTPVerify,
      'catalog': ProductList,
      'product-detail': ProductDetail,
      'cart': Cart,
      'checkout': Checkout,
      'order-confirmation': OrderConfirmation,
      'my-orders': MyOrders,
      'customer-order-detail': CustomerOrderDetail,
      'pending-pool': PendingPool,
      'pending-preview': PendingPreview,
      'claimed': ClaimedList,
      'claimed-detail': ClaimedDetail,
      'my-tasks': MyTasks,
      'task-queue': TaskQueue,
      'task-detail': TaskDetail,
      'pickup-confirm': PickupConfirm,
      'delivery-complete': DeliveryComplete,
      'delivery-failure': DeliveryFailure,
      'inventory': StockLevels,
      'movement-history': MovementHistory,
      'stock-adjustment': StockAdjustment,
      'walkin': WalkIn,
      'walkin-product-select': ProductList,
      'walkin-confirmation': WalkInConfirmation,
      'walkin-history': WalkInHistory,
      'cash-receipts': ReceiptsList,
      'receipt-detail': ReceiptDetail,
      'cash-ledger': CashLedger,
      'cash-reports': CashReportsList,
      'report-new': ReportNew,
      'report-submitted': ReportSubmitted,
      'report-accept': ReportAccept,
      'reconcile-empties': ReconcileEmpties,
      'notifications': NotificationsInbox,
      'notification-detail': NotificationDetail,
      'profile': MyProfile,
      'admin-outlets': AdminOutletsList,
      'admin-outlet-detail': AdminOutletDetail,
      'admin-outlet-edit': AdminOutletEdit,
      'admin-outlet-create': AdminOutletCreate,
      'admin-catalog-vendors': CatalogVendors,
      'admin-catalog-vendor-edit': CatalogVendorEdit,
      'admin-catalog-products': CatalogProducts,
      'admin-catalog-product-edit': CatalogProductEdit,
      'admin-user-lookup': AdminUserLookup,
      'admin-user-detail': AdminUserDetail,
      'admin-permission-grants': AdminPermissionGrants,
      'admin-effective-permissions': AdminEffectivePermissions,
      'admin-grant-permission': AdminGrantPermission,
    };
    return map[id];
  },

  view: function() {
    var now = new Date();
    var hours = now.getHours().toString().padStart(2, '0');
    var mins = now.getMinutes().toString().padStart(2, '0');

    var current = Router.current();
    if (!current || !current.id) {
      current = { id: 'phone-entry', params: {} };
    }

    var ScreenComponent = App.getScreenComponent(current.id);
    if (!ScreenComponent) {
      ScreenComponent = {
        view: function() {
          return m('.screen', [
            m(TopBar, { title: current.id }),
            m('.screen-body', [m('p', 'Screen not found: ' + current.id)])
          ]);
        }
      };
    }
    var showBottomNav = !!Router.getActiveTab();

    return m('.phone-shell', [
      m('.status-bar', [
        m('span', hours + ':' + mins),
        m('span', '')
      ]),
      m('.app-viewport', [
        m('.screen-container', m(ScreenComponent, current.params)),
        showBottomNav ? m(BottomNav) : null
      ]),
      m('.home-indicator')
    ]);
  }
};

Router.resetTo('phone-entry');

m.mount(document.getElementById('app'), { view: function() { return m(App); } });
