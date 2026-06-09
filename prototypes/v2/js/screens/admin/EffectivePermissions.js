var AdminEffectivePermissions = {
  oninit: function(vnode) {
    this.userId = vnode.attrs.userId || '';
    this.isLoading = true;
    this.permissions = [];
    var self = this;
    setTimeout(function() {
      self.permissions = MockData.GRANTS.filter(function(g) { return g.principal_user_id === self.userId && g.status === 'ACTIVE'; });
      self.isLoading = false;
      m.redraw();
    }, 400);
  },
  view: function(vnode) {
    var self = this;
    return m('.screen', [
      m(TopBar, { title: 'Effective Permissions' }),
      m('.screen-body', [
        self.isLoading ? m(SkeletonList, { count: 5 })
        : self.permissions.length === 0
          ? m(EmptyState, { title: 'No active permissions.', icon: 'key' })
          : m('div', self.permissions.map(function(p) {
              return m('.card-row', [
                m('.row-content', [
                  m('.row-title', p.action_id),
                  m('.row-subtitle', p.resource_type + '::' + p.resource_id)
                ])
              ]);
            }))
      ])
    ]);
  }
};
