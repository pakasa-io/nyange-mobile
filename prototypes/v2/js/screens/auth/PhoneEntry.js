var PhoneEntry = {
  oninit: function() {
    this.phone = '+254';
    this.error = null;
    this.isLoading = false;
  },
  view: function(vnode) {
    var self = this;
    return m('.screen', [
      m(TopBar, { hideBack: true }),
      m('.screen-body.auth-shell', [
        m('.auth-content', [
          m('.auth-header', [
            m('h1', 'Welcome'),
            m('p', 'Enter your phone number to continue')
          ]),
          m('.auth-form', [
            m('wa-input', { label: 'Phone Number', placeholder: '+254 700 000000', value: self.phone, oninput: function(e) { self.phone = e.target.value; self.error = null; }, style: { width: '100%' } }),
            self.error ? m('wa-alert', { variant: 'danger' }, self.error) : null,
            m('wa-button', { appearance: 'filled', style: { width: '100%' }, disabled: !self.phone || self.isLoading, loading: self.isLoading, onclick: function() {
              if (!self.phone || self.phone.length < 7) { self.error = 'Enter a valid phone number including country code.'; return; }
              self.isLoading = true;
              self.error = null;
              setTimeout(function() {
                self.isLoading = false;
                Router.push('otp-verify', { phone: self.phone });
                m.redraw();
              }, 600);
            } }, 'Send Code')
          ])
        ])
      ])
    ]);
  }
};
