var MyProfile = {
  oninit: function() {
    this.isEditing = false;
    this.name = Store.session.displayName || '';
    this.phone = Store.session.phone || '';
    this.error = null;
    this.isSaving = false;
    this.signOutOpen = false;
  },
  view: function() {
    var self = this;
    return m('.screen', [
      m(TopBar, { title: 'My Profile' }),
      m('.screen-body', [
        m('div', { style: { textAlign: 'center', marginBottom: '24px' } }, [
          m('wa-icon', { name: 'user', style: { fontSize: '64px', color: '#ccc' } }),
        ]),
        self.isEditing
          ? m('div', [
              m('.form-group', [m('label', 'Display Name'), m('input', { value: self.name, oninput: function(e) { self.name = e.target.value; }, maxlength: '160', style: { width: '100%' } })]),
              m('.form-group', [m('label', 'Phone'), m('input', { value: self.phone, oninput: function(e) { self.phone = e.target.value; }, style: { width: '100%' } })]),
              self.error ? m('wa-alert', { variant: 'danger' }, self.error) : null,
              m('div', { style: { display: 'flex', gap: '8px', marginTop: '8px' } }, [
                m('wa-button', { appearance: 'outlined', style: { flex: 1 }, onclick: function() { self.isEditing = false; self.name = Store.session.displayName; self.phone = Store.session.phone; } }, 'Cancel'),
                m('wa-button', { appearance: 'filled', style: { flex: 1 }, loading: self.isSaving, disabled: !self.name || self.isSaving, onclick: function() {
                  self.isSaving = true;
                  setTimeout(function() {
                    self.isSaving = false;
                    self.isEditing = false;
                    Store.session.displayName = self.name;
                    Store.session.phone = self.phone;
                    m.redraw();
                  }, 500);
                } }, 'Save')
              ])
            ])
          : m('div', [
              m('.detail-row', [m('.detail-label', 'Name'), m('.detail-value', Store.session.displayName || '-')]),
              m('.detail-row', [m('.detail-label', 'Phone'), m('.detail-value', Store.session.phone || '-')]),
              m('.detail-row', [m('.detail-label', 'Status'), m('.detail-value', m(StatusBadge, { status: 'ACTIVE' }))]),
              m('wa-button', { appearance: 'outlined', style: { width: '100%', marginTop: '16px' }, onclick: function() { self.isEditing = true; } }, 'Edit Profile')
            ]),
        m('wa-divider', { style: { margin: '24px 0' } }),
        m('wa-button', { appearance: 'outlined', style: { width: '100%', '--wa-color-primary-600': '#dc2626' }, onclick: function() { self.signOutOpen = true; } }, 'Sign Out'),

        m(ConfirmDialog, {
          open: self.signOutOpen,
          title: 'Sign out of your account?',
          confirmLabel: 'Sign Out',
          destructive: true,
          onCancel: function() { self.signOutOpen = false; },
          onConfirm: function() {
            self.signOutOpen = false;
            Store.session.grants = [];
            Router.resetTo('phone-entry');
          }
        })
      ])
    ]);
  }
};
