window.App = window.App || {};

window.App.State = (function() {
  var TOKEN_KEY = 'nyange_auth_token';
  var USER_KEY = 'nyange_current_user';
  var ROLE_KEY = 'nyange_active_role';

  function getAuthToken() { return localStorage.getItem(TOKEN_KEY); }
  function setAuthToken(token) { localStorage.setItem(TOKEN_KEY, token); }
  function clearAuth() { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(USER_KEY); }

  function getCurrentUser() {
    try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null'); } catch(e) { return null; }
  }
  function setCurrentUser(user) {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }

  function getActiveRole() { return localStorage.getItem(ROLE_KEY) || 'super_admin'; }

  var ROLE_PRESETS = {
    customer: ['orders.create'],
    outlet_operator: ['orders.pool.read', 'orders.claim', 'inventory.read', 'cash.receipt.read', 'catalog.read'],
    delivery_agent: ['fulfillment.task.assign', 'fulfillment.task.pickup', 'cash.report.create', 'catalog.read'],
    cash_supervisor: ['cash.report.accept', 'cash.receipt.read'],
    catalog_admin: ['catalog.product.create', 'catalog.vendor.create', 'catalog.read'],
    outlet_admin: ['outlets.create', 'outlets.read'],
    permission_admin: ['identity.permission.grant', 'identity.permission.read'],
    super_admin: ['orders.create', 'orders.pool.read', 'orders.claim', 'inventory.read', 'cash.receipt.read', 'cash.report.create', 'cash.report.accept', 'fulfillment.task.assign', 'fulfillment.task.pickup', 'catalog.product.create', 'catalog.vendor.create', 'catalog.read', 'outlets.create', 'outlets.read', 'identity.permission.grant', 'identity.permission.read']
  };

  function getPermissions() {
    var role = getActiveRole();
    return ROLE_PRESETS[role] || ROLE_PRESETS.super_admin;
  }

  function getRoles() {
    var perms = getPermissions();
    return {
      isCustomer: perms.indexOf('orders.create') >= 0,
      isOutletOperator: perms.indexOf('orders.pool.read') >= 0 || perms.indexOf('orders.claim') >= 0,
      isDeliveryAgent: perms.indexOf('fulfillment.task.assign') >= 0 || perms.indexOf('fulfillment.task.pickup') >= 0,
      isCashSupervisor: perms.indexOf('cash.report.accept') >= 0,
      isCatalogAdmin: perms.indexOf('catalog.product.create') >= 0,
      isOutletAdmin: perms.indexOf('outlets.create') >= 0,
      isPermissionAdmin: perms.indexOf('identity.permission.grant') >= 0
    };
  }

  function switchRole(roleName) {
    localStorage.setItem(ROLE_KEY, roleName);
    if (typeof m !== 'undefined') m.redraw();
  }

  function getRoleSwitcherOptions() {
    return [
      { value: 'super_admin', label: 'Super Admin (All)' },
      { value: 'customer', label: 'Customer' },
      { value: 'outlet_operator', label: 'Outlet Operator' },
      { value: 'delivery_agent', label: 'Delivery Agent' },
      { value: 'cash_supervisor', label: 'Cash Supervisor' },
      { value: 'catalog_admin', label: 'Catalog Admin' },
      { value: 'outlet_admin', label: 'Outlet Admin' },
      { value: 'permission_admin', label: 'Permission Admin' }
    ];
  }

  return {
    getAuthToken: getAuthToken,
    setAuthToken: setAuthToken,
    clearAuth: clearAuth,
    getCurrentUser: getCurrentUser,
    setCurrentUser: setCurrentUser,
    getActiveRole: getActiveRole,
    getPermissions: getPermissions,
    getRoles: getRoles,
    switchRole: switchRole,
    getRoleSwitcherOptions: getRoleSwitcherOptions
  };
})();
