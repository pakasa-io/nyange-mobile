var Router = {
  stack: [],
  activeTab: null,

  current: function() {
    return this.stack.length > 0 ? this.stack[this.stack.length - 1] : null;
  },

  push: function(id, params) {
    params = params || {};
    this.stack.push({ id: id, params: params });
    m.redraw();
  },

  pop: function() {
    if (this.stack.length > 1) {
      this.stack.pop();
      m.redraw();
    }
  },

  replace: function(id, params) {
    params = params || {};
    if (this.stack.length > 0) {
      this.stack[this.stack.length - 1] = { id: id, params: params };
    } else {
      this.stack.push({ id: id, params: params });
    }
    m.redraw();
  },

  setTab: function(tabId, screenId) {
    this.activeTab = tabId;
    this.stack = [{ id: screenId || tabId, params: {}, tabRoot: true, tab: tabId }];
    m.redraw();
  },

  getActiveTab: function() {
    return this.activeTab;
  },

  navigateTo: function(screenId, params) {
    this.push(screenId, params || {});
  },

  resetTo: function(screenId, params) {
    this.stack = [{ id: screenId, params: params || {} }];
    this.activeTab = null;
    m.redraw();
  }
};
