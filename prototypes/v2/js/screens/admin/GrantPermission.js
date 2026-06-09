var AdminGrantPermission = {
  oninit: function(vnode) {
    this.user = vnode.attrs.user;
    this.principalType = 'User';
    this.userId = this.user ? this.user.id : '';
    this.actionId = '';
    this.resourceType = '';
    this.resourceId = '';
    this.isLoading = false;
    this.error = null;
  },
  view: function(vnode) {
    var self = this;
    return m('.screen', [
      m(TopBar, { title: 'Grant Permission' }),
      m('.screen-body', [
        m('div', { style: { display: 'flex', gap: '8px', marginBottom: '16px' } }, [
          m('wa-button', { appearance: self.principalType === 'User' ? 'filled' : 'outlined', size: 'small', onclick: function() { self.principalType = 'User'; } }, 'User'),
          m('wa-button', { appearance: self.principalType === 'Service' ? 'filled' : 'outlined', size: 'small', onclick: function() { self.principalType = 'Service'; } }, 'Service'),
        ]),
        self.principalType === 'User' ? m('.form-group', [m('label', 'Principal User ID'), m('input', { value: self.userId, oninput: function(e) { self.userId = e.target.value; }, style: { width: '100%' } })]) : null,
        m('.form-group', [m('label', 'Action ID *'), m('input', { value: self.actionId, oninput: function(e) { self.actionId = e.target.value; }, placeholder: 'e.g. orders.create', style: { width: '100%' } })]),
        m('.form-group', [m('label', 'Resource Type *'), m('input', { value: self.resourceType, oninput: function(e) { self.resourceType = e.target.value; }, placeholder: 'e.g. System', style: { width: '100%' } })]),
        m('.form-group', [m('label', 'Resource ID *'), m('input', { value: self.resourceId, oninput: function(e) { self.resourceId = e.target.value; }, placeholder: 'e.g. orders', style: { width: '100%' } })]),
        self.error ? m('wa-alert', { variant: 'danger' }, self.error) : null,
        m('wa-button', { appearance: 'filled', style: { width: '100%', marginTop: '16px' }, disabled: !self.actionId || !self.resourceType || !self.resourceId || (self.principalType === 'User' && !self.userId) || self.isLoading, loading: self.isLoading, onclick: function() {
          self.isLoading = true;
          setTimeout(function() {
            self.isLoading = false;
            var newGrant = {
              policy_id: 'POL-NEW',
              principal_user_id: self.userId,
              action_id: self.actionId,
              resource_type: self.resourceType,
              resource_id: self.resourceId,
              status: 'ACTIVE'
            };
            MockData.GRANTS.push(newGrant);
            Router.pop();
            m.redraw();
          }, 500);
        } }, 'Grant Permission')
      ])
    ]);
  }
};
