var DevPanel = {
  open: false,

  view: function() {
    var self = this;
    return [
      m('.dev-panel-btn', [
        m('wa-button', { appearance: 'filled', size: 'small', onclick: function() { self.open = !self.open; } }, 'Dev')
      ]),
      self.open ? m('div', { style: { position: 'fixed', top: 0, right: 0, bottom: 0, width: '300px', background: '#1a1a2e', color: '#fff', zIndex: 10000, overflowY: 'auto', padding: '16px', boxShadow: '-4px 0 20px rgba(0,0,0,.5)', fontSize: '13px' } }, [
        m('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' } }, [
          m('strong', { style: { color: '#ffd700' } }, 'Prototype Dev Mode'),
          m('wa-button', { appearance: 'plain', size: 'small', style: { color: '#fff' }, onclick: function() { self.open = false; } }, m('wa-icon', { name: 'xmark' }))
        ]),
        m('p', { style: { color: '#aaa', fontSize: '11px', marginBottom: '16px' } }, 'Not visible in production'),
        m('div', { style: { marginBottom: '12px' } }, [
          m('div', { style: { fontWeight: 600, marginBottom: '8px', color: '#ccc' } }, 'Session Presets'),
          Object.keys(Store.GRANT_PRESETS).map(function(key) {
            return m('wa-button', {
              appearance: Store.session.preset === key ? 'filled' : 'outlined',
              size: 'small',
              style: { width: '100%', marginBottom: '4px' },
              onclick: function() {
                Store.setPreset(key);
                Router.activeTab = null;
                Router.stack = [];
                if (key === 'customer') { Router.setTab('catalog', 'catalog'); }
                else if (key === 'operator') { Router.setTab('pending-pool', 'pending-pool'); }
                else if (key === 'delivery') { Router.setTab('my-tasks', 'my-tasks'); }
                else if (key === 'cash_super') { Router.setTab('cash', 'cash-reports'); }
                else if (key === 'catalog_admin') { Router.setTab('admin', 'admin-catalog-vendors'); }
                else if (key === 'outlet_admin') { Router.setTab('admin', 'admin-outlets'); }
                else if (key === 'perm_admin') { Router.setTab('admin', 'admin-user-lookup'); }
              }
            }, {
              'customer': 'Customer',
              'operator': 'Outlet Operator',
              'delivery': 'Delivery Agent',
              'cash_super': 'Cash Supervisor',
              'catalog_admin': 'Catalog Admin',
              'outlet_admin': 'Outlet Admin',
              'perm_admin': 'Permission Admin'
            }[key]);
          })
        ]),
        m('hr', { style: { borderColor: '#333' } }),
        m('div', { style: { marginTop: '12px' } }, [
          m('div', { style: { fontWeight: 600, marginBottom: '8px', color: '#ccc' } }, 'Current Grants: ' + Store.session.grants.length),
          m('wa-button', {
            appearance: 'outlined', size: 'small',
            style: { width: '100%', color: '#fca5a5', borderColor: '#fca5a5' },
            onclick: function() { Store.session.grants = []; Router.resetTo('phone-entry'); self.open = false; }
          }, 'Reset (Sign Out)')
        ])
      ]) : null
    ];
  }
};
