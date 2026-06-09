var AdminPermissionGrants = {
  oninit: function() {
    this.isLoading = true;
    this.grants = [];
    this.confirmOpen = false;
    this.pendingRevokeId = null;
    var self = this;
    setTimeout(function() {
      self.grants = MockData.GRANTS.slice();
      self.isLoading = false;
      m.redraw();
    }, 400);
  },
  view: function() {
    var self = this;
    return m('.screen', [
      m(TopBar, { title: 'Permission Grants' }),
      m('.screen-body', [
        self.isLoading ? m(SkeletonList, { count: 5 })
        : self.grants.length === 0
          ? m(EmptyState, { title: 'No permission grants configured.', icon: 'key' })
          : m('div', self.grants.map(function(g) {
              return m('wa-card', { style: { marginBottom: '8px', padding: '12px' } }, [
                m('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' } }, [
                  m('div', { style: { flex: 1 } }, [
                    m('div', { style: { fontSize: '14px', fontWeight: 500 } }, g.action_id),
                    m('div', { style: { fontSize: '12px', color: '#666' } }, g.resource_type + '::' + g.resource_id),
                    m('div', { style: { fontSize: '11px', color: '#999' } }, 'User: ' + (g.principal_user_id || '-'))
                  ]),
                  m('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' } }, [
                    m(StatusBadge, { status: g.status }),
                    g.status === 'ACTIVE' ? m('wa-button', { appearance: 'plain', size: 'small', style: { color: '#dc2626', fontSize: '12px' }, onclick: function() { self.pendingRevokeId = g.policy_id; self.confirmOpen = true; } }, 'Revoke') : null
                  ])
                ])
              ]);
            }))
      ], { position: 'relative' }),

      m('wa-button', { appearance: 'filled', style: { position: 'absolute', bottom: '16px', right: '16px', borderRadius: '50%', width: '48px', height: '48px', minWidth: '48px', padding: 0, fontSize: '24px', zIndex: 10 }, onclick: function() { Router.push('admin-grant-permission', {}); } }, '+'),

      m(ConfirmDialog, {
        open: self.confirmOpen,
        title: 'Revoke this permission grant?',
        body: 'The user will lose access immediately.',
        confirmLabel: 'Revoke',
        destructive: true,
        onCancel: function() { self.confirmOpen = false; self.pendingRevokeId = null; },
        onConfirm: function() {
          for (var i = 0; i < self.grants.length; i++) {
            if (self.grants[i].policy_id === self.pendingRevokeId) { self.grants[i].status = 'REVOKED'; break; }
          }
          self.confirmOpen = false;
          self.pendingRevokeId = null;
        }
      })
    ]);
  }
};
