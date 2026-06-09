// js/router.js — Nyange v3 navigation router

const Router = {
  stack: [],
  activeTab: null,
  direction: 'forward', // 'forward' | 'back'

  push(id, params = {}) {
    const screen = Router.registry[id];
    if (!screen) { console.warn('Unknown screen:', id); return; }
    this.direction = 'forward';
    this.stack.push({ id, params, component: screen });
    m.redraw();
  },

  pop() {
    if (this.stack.length <= 1) return;
    this.direction = 'back';
    this.stack.pop();
    m.redraw();
  },

  replace(id, params = {}) {
    const screen = Router.registry[id];
    if (!screen) { console.warn('Unknown screen:', id); return; }
    this.direction = 'forward';
    this.stack.pop();
    this.stack.push({ id, params, component: screen });
    m.redraw();
  },

  setTab(tabId) {
    this.activeTab = tabId;
    const root = Router.tabRoots[tabId];
    if (root) {
      this.direction = 'forward';
      this.stack = [{ id: root, params: {}, component: Router.registry[root] }];
      m.redraw();
    }
  },

  current() {
    return this.stack[this.stack.length - 1] || null;
  },

  canGoBack() {
    return this.stack.length > 1;
  },

  // Screen registry — populated by screen files
  registry: {},

  // Tab root mappings
  tabRoots: {
    'catalog': 'catalog-product-list',
    'my-orders': 'my-orders',
    'pending-pool': 'pending-pool',
    'claimed-orders': 'claimed-list',
    'task-queue': 'task-queue',
    'inventory': 'inventory-stock-levels',
    'cash': 'cash-receipts-list',
    'admin': 'admin-outlets-list',
    'notifications': 'notifications-inbox',
    'profile': 'profile-my',
  },
};

window.Router = Router;
