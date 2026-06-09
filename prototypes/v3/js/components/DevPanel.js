// js/components/DevPanel.js — role preset switcher

const DevPanel = {
  open: false,

  view(vnode) {
    return [
      // Dev button (outside phone frame)
      m('button.dev-panel-btn', {
        onclick: () => { DevPanel.open = true; }
      }, '\u2699'),

      // Dev panel sheet
      DevPanel.open ? m('.dev-panel-backdrop', {
        onclick: (e) => { if (e.target === e.currentTarget) DevPanel.open = false; }
      }, m('.dev-panel-sheet', [
        m('.dev-panel-header', [
          m('div', [
            m('strong', 'Dev Panel'),
            m('div.dev-badge', '\uD83E\uDDEA Prototype Dev Mode'),
          ]),
          m('button', { onclick: () => { DevPanel.open = false; }, style: { border:'none', background:'none', fontSize:'18px', cursor:'pointer' } }, '\u2715'),
        ]),

        m('div', { style: { marginBottom:'12px' } }, [
          m('strong', { style: { display:'block', marginBottom:'8px' } }, 'Session Presets'),
          ['customer','operator','delivery','cash_super','catalog_admin','outlet_admin','perm_admin'].map(name => {
            const labels = {
              customer: '\uD83D\uDED2 Customer',
              operator: '\uD83D\uDCCB Outlet Operator',
              delivery: '\uD83D\uDE9A Delivery Agent',
              cash_super: '\uD83D\uDCBC Cash Supervisor',
              catalog_admin: '\uD83D\uDCE6 Catalog Admin',
              outlet_admin: '\uD83C\uDFE2 Outlet Admin',
              perm_admin: '\uD83D\uDD11 Permission Admin',
            };
            return m('button.btn.btn-sm.btn-outline', {
              style: { margin:'2px' },
              onclick: () => {
                Store.setPreset(name);
                DevPanel.open = false;
              }
            }, labels[name] || name);
          }),
        ]),

        m('div', { style: { marginBottom:'12px' } }, [
          m('strong', { style: { display:'block', marginBottom:'8px' } }, 'Current Grants'),
          m('div', { style: { fontSize:'12px', color:'#666' } },
            Store.session.grants.length === 0
              ? m('em', 'No grants — showing auth screen')
              : Store.session.grants.map(g => m('span.badge.badge-sm.badge-outline', { style: { margin:'1px' } }, g))
          ),
        ]),

        m('button.btn.btn-sm.btn-ghost.btn-error', {
          onclick: () => {
            Store.session.grants = [];
            Router.push('auth-phone', {});
            DevPanel.open = false;
          }
        }, 'Reset (Logout)'),
      ])) : null,
    ];
  }
};

window.DevPanel = DevPanel;
