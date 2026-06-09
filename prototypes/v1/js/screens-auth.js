window.App = window.App || {};

window.App.ScreensAuth = (function() {
  var State = window.App.State;
  var Data = window.App.Data;
  var COPY = window.App.COPY;
  var Components = window.App.Components;
  var Layouts = window.App.Layouts;

  function PhoneEntry() {
    var phone_number = '';
    var is_sending = false;
    var auth_error_msg = null;

    function isValidPhone(phone) {
      return phone && /^\+[0-9]{10,}$/.test(phone.trim());
    }

    function sendCode() {
      var phone = phone_number.trim();
      if (!isValidPhone(phone)) return;
      is_sending = true;
      auth_error_msg = null;
      Data.apiStub('POST /auth/send-otp').then(function(res) {
        is_sending = false;
        if (res.status >= 200 && res.status < 300) {
          m.route.set('/verify-otp', { phone: phone });
        } else {
          auth_error_msg = COPY.common.error.server;
          m.redraw();
        }
      }).catch(function() {
        is_sending = false;
        auth_error_msg = COPY.common.error.network;
        m.redraw();
      });
    }

    return {
      view: function() {
        var phoneValid = isValidPhone(phone_number);

        var header = [
          m('div', { style: { textAlign: 'center', paddingTop: '40px' } }, [
            m('div', {
              style: {
                width: '72px', height: '72px', margin: '0 auto 20px', borderRadius: '18px',
                background: 'linear-gradient(135deg, #0052CC, #00B8D9)',
                display: 'flex', alignItems: 'center', justifyContent: 'center'
              }
            }, m('span', { style: { fontSize: '32px', color: '#fff', fontWeight: '700' } }, 'N')),
            m('h1', { style: { fontSize: '24px', fontWeight: '700', color: '#172B4D', margin: '0 0 8px' } }, COPY.auth.phone.title),
            m('p', { style: { fontSize: '14px', color: '#5E6C84', margin: 0, lineHeight: '1.5' } }, COPY.auth.phone.subtitle)
          ])
        ];

        var body = [
          auth_error_msg ? m(Components.ErrorBanner, {
            message: auth_error_msg,
            retryAction: sendCode,
            retryLabel: COPY.common.retry,
            ondismiss: function() { auth_error_msg = null; }
          }) : null,
          m('div', {}, [
            m('label', {
              style: {
                fontSize: '13px', fontWeight: '600', color: '#5E6C84',
                display: 'block', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.5px'
              }
            }, COPY.auth.phone.label),
            m('input', {
              type: 'tel',
              placeholder: COPY.auth.phone.placeholder,
              value: phone_number,
              oninput: function(e) { phone_number = e.target.value; auth_error_msg = null; m.redraw(); },
              style: {
                width: '100%', padding: '14px 16px', borderRadius: '10px',
                border: '1.5px solid ' + (phoneValid ? '#0052CC' : '#DFE1E6'),
                fontSize: '16px', outline: 'none', boxSizing: 'border-box',
                color: '#172B4D', background: '#FAFBFC',
                transition: 'border-color 0.15s'
              }
            }),
            !phoneValid && phone_number.length > 0 ? m('p', {
              style: { fontSize: '12px', color: '#DE350B', margin: '6px 0 0' }
            }, 'Enter a valid phone starting with + (e.g. +254712345678)') : null
          ])
        ];

        var footer = [
          m(Components.PrimaryBtn, {
            enabled: phoneValid && !is_sending,
            loading: is_sending,
            label: is_sending ? COPY.auth.phone.sending : COPY.auth.phone.send_otp,
            onclick: sendCode
          })
        ];

        return m(Layouts.DefaultMobileLayout, { header: header, body: body, footer: footer });
      }
    };
  }

  function OTPVerification() {
    var otp_code = '';
    var is_verifying = false;
    var auth_error_msg = null;
    var resend_cooldown = 0;
    var attempts_remaining = 3;
    var phone = '';
    var cooldownTimer = null;

    function startCooldown() {
      resend_cooldown = 30;
      clearInterval(cooldownTimer);
      cooldownTimer = setInterval(function() {
        resend_cooldown--;
        if (resend_cooldown <= 0) {
          clearInterval(cooldownTimer);
          cooldownTimer = null;
        }
        m.redraw();
      }, 1000);
    }

    function stopCooldown() {
      if (cooldownTimer) {
        clearInterval(cooldownTimer);
        cooldownTimer = null;
      }
      resend_cooldown = 0;
    }

    function resendCode() {
      if (resend_cooldown > 0) return;
      otp_code = '';
      auth_error_msg = null;
      Data.apiStub('POST /auth/send-otp').then(function() {
        startCooldown();
        m.redraw();
      }).catch(function() {
        auth_error_msg = COPY.common.error.network;
        m.redraw();
      });
    }

    function verifyCode() {
      if (otp_code.length !== 6 || is_verifying) return;
      if (attempts_remaining <= 0) {
        auth_error_msg = COPY.auth.error.too_many_attempts;
        m.redraw();
        return;
      }

      is_verifying = true;
      auth_error_msg = null;
      m.redraw();

      if (otp_code === '000000') {
        Data.apiStub('POST /auth/verify-otp').then(function(res) {
          is_verifying = false;
          if (res.status >= 200 && res.status < 300) {
            State.setAuthToken(res.data.token);
            m.route.set('/home');
          } else {
            auth_error_msg = COPY.common.error.server;
            m.redraw();
          }
        }).catch(function() {
          is_verifying = false;
          auth_error_msg = COPY.common.error.network;
          m.redraw();
        });
      } else if (otp_code === '111111') {
        setTimeout(function() {
          is_verifying = false;
          auth_error_msg = COPY.auth.error.expired_code;
          m.redraw();
        }, 600);
      } else {
        setTimeout(function() {
          is_verifying = false;
          attempts_remaining--;
          otp_code = '';
          if (attempts_remaining <= 0) {
            auth_error_msg = COPY.auth.error.too_many_attempts;
          } else {
            auth_error_msg = COPY.auth.error.invalid_code;
          }
          m.redraw();
        }, 600);
      }
    }

    return {
      oninit: function() {
        phone = m.route.param('phone') || '';
      },
      onremove: function() {
        stopCooldown();
      },
      view: function() {
        var header = [
          m('div', { style: { display: 'flex', alignItems: 'flex-start', gap: '12px', paddingTop: '8px' } }, [
            m('button', {
              onclick: function() { stopCooldown(); m.route.set('/login'); },
              style: {
                background: 'none', border: 'none', fontSize: '22px', cursor: 'pointer',
                padding: '0 4px 0 0', color: '#172B4D', lineHeight: '1',
                marginTop: '2px'
              }
            }, '\u2190'),
            m('div', { style: { flex: 1 } }, [
              m('h1', { style: { fontSize: '20px', fontWeight: '700', color: '#172B4D', margin: 0 } }, COPY.auth.otp.title),
              m('p', { style: { fontSize: '14px', color: '#5E6C84', margin: '4px 0 0' } },
                COPY.auth.otp.subtitle + ' ',
                m('strong', { style: { color: '#172B4D' } }, phone)
              )
            ])
          ])
        ];

        var isErrorFatal = attempts_remaining <= 0;

        var body = [
          auth_error_msg ? m(Components.ErrorBanner, {
            message: auth_error_msg,
            retryAction: isErrorFatal ? null : function() { auth_error_msg = null; otp_code = ''; },
            retryLabel: isErrorFatal ? null : COPY.common.retry,
            ondismiss: function() { auth_error_msg = null; otp_code = ''; }
          }) : null,
          m('div', { style: { textAlign: 'center', marginTop: '32px' } }, [
            m('label', {
              style: {
                fontSize: '13px', fontWeight: '600', color: '#5E6C84',
                display: 'block', marginBottom: '16px',
                textTransform: 'uppercase', letterSpacing: '0.5px'
              }
            }, COPY.auth.otp.label),
            m('input', {
              type: 'tel',
              inputmode: 'numeric',
              pattern: '[0-9]*',
              maxlength: 6,
              value: otp_code,
              disabled: isErrorFatal,
              oninput: function(e) {
                var val = e.target.value.replace(/[^0-9]/g, '');
                otp_code = val.slice(0, 6);
                auth_error_msg = null;
              },
              placeholder: '000000',
              style: {
                width: '240px', padding: '16px 8px', borderRadius: '12px',
                border: '2px solid ' + (isErrorFatal ? '#DFE1E6' : (otp_code.length === 6 ? '#0052CC' : '#DFE1E6')),
                fontSize: '26px', fontWeight: '700', textAlign: 'center',
                letterSpacing: '12px', outline: 'none', boxSizing: 'border-box',
                color: isErrorFatal ? '#97A0AF' : '#172B4D',
                background: isErrorFatal ? '#F4F5F7' : '#fff',
                transition: 'border-color 0.15s'
              },
              oncreate: function(vnode) { vnode.dom.focus(); }
            }),
            attempts_remaining < 3 && !isErrorFatal ? m('p', {
              style: { fontSize: '12px', color: '#DE350B', margin: '8px 0 0' }
            }, 'Attempts remaining: ' + attempts_remaining) : null
          ]),
          m('div', { style: { textAlign: 'center', marginTop: '24px' } }, [
            resend_cooldown > 0
              ? m('span', { style: { fontSize: '14px', color: '#97A0AF' } },
                  COPY.auth.otp.resend_cooldown.replace('{seconds}', resend_cooldown))
              : m('a', {
                  href: '#',
                  onclick: function(e) { e.preventDefault(); resendCode(); },
                  style: {
                    fontSize: '14px', color: '#0052CC', textDecoration: 'none',
                    fontWeight: '600'
                  }
                }, COPY.auth.otp.resend)
          ])
        ];

        var footer = [
          m(Components.PrimaryBtn, {
            enabled: otp_code.length === 6 && !is_verifying && !isErrorFatal,
            loading: is_verifying,
            label: is_verifying ? COPY.auth.otp.verifying : COPY.auth.otp.verify,
            onclick: verifyCode
          })
        ];

        return m(Layouts.DefaultMobileLayout, { header: header, body: body, footer: footer });
      }
    };
  }

  return {
    PhoneEntry: PhoneEntry,
    OTPVerification: OTPVerification
  };
})();
