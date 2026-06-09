var AdminUserDetail = {
  oninit: function(vnode) {
    this.user = vnode.attrs.user;
    this.permissions = [];
    this.isLoading = false;
    var self = this;
    if (this.user) {
      self.isLoading = true;
      setTimeout(function() {
        self.permissions = MockData.GRANTS.filter(function(g) {
          return g.principal_user_id === self.user.id && g.status === 'ACTIVE';
        });
        self.isLoading = false;
        m.redraw();
      }, 300);
    }
  },
  view: function(vnode) {
    var self = this;
    var u = self.user;
    if (!u) return m('.screen', [m(TopBar, { title: 'User' }), m('.screen-body', [m('p', 'Not found.')])]);
    return m('.screen', [
      m(TopBar, { title: 'User Detail' }),
      m('.screen-body', [
        m('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' } }, [
          m('h2', { style: { margin: 0 } }, u.display_name || 'User'),
          m(StatusBadge, { status: u.status })
        ]),
        m('.detail-row', [m('.detail-label', 'Phone'), m('.detail-value', u.phone || '-')]),
        m('.detail-row', [m('.detail-label', 'User ID'), m('.detail-value', u.id)]),

        m('h3', { style: { marginTop: '16px' } }, 'Effective Permissions'),
        self.isLoading ? m(SkeletonList, { count: 3 })
        : self.permissions.length === 0
          ? m('p', { style: { color: '#999' } }, 'No permissions granted.')
          : m('div', self.permissions.map(function(p) {
              return m('wa-card', { style: { marginBottom: '8px', padding: '8px 12px' } }, [
                m('div', { style: { fontSize: '14px', fontWeight: 500 } }, p.action_id),
                m('div', { style: { fontSize: '12px', color: '#666' } }, p.resource_type + '::' + p.resource_id)
              ]);
            })),

        m('wa-button', { appearance: 'filled', style: { width: '100%', marginTop: '16px' }, onclick: function() { Router.push('admin-grant-permission', { user: u }); } }, 'Grant Permission')
      ])
    ]);
  }
};
