var OTPVerify = {
  oninit: function(vnode) {
    this.phone = vnode.attrs.phone || '+254700000000';
    this.otp = '';
    this.error = null;
    this.isLoading = false;
    this.resendCooldown = 0;
    this.cooldownTimer = null;
  },
  onremove: function() {
    if (this.cooldownTimer) clearInterval(this.cooldownTimer);
  },
  view: function(vnode) {
    var self = this;
    return m('.screen', [
      m(TopBar, { title: 'Verify', onBack: function() { Router.pop(); } }),
      m('.screen-body.auth-shell', [
        m('.auth-content', [
          m('.auth-header', [
            m('h1', 'Enter the code'),
            m('p', 'We sent a 6-digit code to ' + self.phone)
          ]),
          m('.auth-form', [
            m('wa-input', { label: 'Verification Code', value: self.otp, type: 'text', maxlength: '6', inputmode: 'numeric', style: { width: '100%', textAlign: 'center', fontSize: '24px', letterSpacing: '8px' }, oninput: function(e) {
              self.otp = e.target.value.replace(/[^0-9]/g, '').slice(0, 6);
              self.error = null;
            } }),
            self.error ? m('wa-alert', { variant: 'danger' }, self.error) : null,
            m('wa-button', { appearance: 'filled', style: { width: '100%' }, disabled: self.otp.length !== 6 || self.isLoading, loading: self.isLoading, onclick: function() {
              if (self.otp.length !== 6) { self.error = 'Enter the 6-digit code'; return; }
              self.isLoading = true;
              setTimeout(function() {
                self.isLoading = false;
                Router.resetTo('home');
                m.redraw();
              }, 600);
            } }, 'Verify'),
            m('div', { style: { textAlign: 'center', marginTop: '16px' } }, [
              self.resendCooldown > 0
                ? m('span', { style: { color: '#999', fontSize: '14px' } }, 'Resend in ' + self.resendCooldown + 's')
                : m('wa-button', { appearance: 'plain', size: 'small', onclick: function() {
                    self.resendCooldown = 30;
                    if (self.cooldownTimer) clearInterval(self.cooldownTimer);
                    self.cooldownTimer = setInterval(function() {
                      self.resendCooldown--;
                      if (self.resendCooldown <= 0) { clearInterval(self.cooldownTimer); }
                      m.redraw();
                    }, 1000);
                  } }, 'Resend Code')
            ])
          ])
        ])
      ])
    ]);
  }
};
