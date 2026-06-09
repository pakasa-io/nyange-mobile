var AdminUserLookup = {
  oninit: function() {
    this.lookupValue = '';
    this.lookupType = 'user_id';
    this.result = null;
    this.isLoading = false;
    this.error = null;
  },
  view: function() {
    var self = this;
    return m('.screen', [
      m(TopBar, { title: 'User Lookup' }),
      m('.screen-body', [
        m('div', { style: { display: 'flex', gap: '8px', marginBottom: '16px' } }, [
          m('wa-button', { appearance: self.lookupType === 'user_id' ? 'filled' : 'outlined', size: 'small', onclick: function() { self.lookupType = 'user_id'; } }, 'App User ID'),
          m('wa-button', { appearance: self.lookupType === 'cognito_sub' ? 'filled' : 'outlined', size: 'small', onclick: function() { self.lookupType = 'cognito_sub'; } }, 'Cognito Sub'),
        ]),
        m('.form-group', [m('label', 'User ID or Cognito Sub'), m('input', { value: self.lookupValue, oninput: function(e) { self.lookupValue = e.target.value; self.result = null; }, style: { width: '100%' } })]),
        self.error ? m('wa-alert', { variant: 'danger' }, self.error) : null,
        m('wa-button', { appearance: 'filled', style: { width: '100%' }, disabled: !self.lookupValue || self.isLoading, loading: self.isLoading, onclick: function() {
          self.isLoading = true;
          self.error = null;
          setTimeout(function() {
            self.isLoading = false;
            var found = null;
            for (var i = 0; i < MockData.USERS.length; i++) {
              if (MockData.USERS[i].id === self.lookupValue || MockData.USERS[i].phone === self.lookupValue) {
                found = MockData.USERS[i]; break;
              }
            }
            if (found) self.result = found;
            else self.error = 'No user found with that identifier.';
            m.redraw();
          }, 400);
        } }, 'Look Up'),

        self.result ? m('wa-card', { style: { marginTop: '16px', padding: '16px' } }, [
          m('.row-title', self.result.display_name || 'No display name'),
          m('.row-subtitle', self.result.phone || '-'),
          m('div', { style: { marginTop: '8px' } }, m(StatusBadge, { status: self.result.status })),
          m('wa-button', { appearance: 'outlined', style: { width: '100%', marginTop: '12px' }, onclick: function() { Router.push('admin-user-detail', { user: self.result }); } }, 'View User Detail')
        ]) : null
      ])
    ]);
  }
};
