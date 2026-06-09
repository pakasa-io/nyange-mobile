// js/screens/auth/OTPVerify.js — auth screen: OTP verification

const OTPVerify = {
  oninit(vnode) {
    this.phone = vnode.attrs.phone || '+254712345678'
    this.code = ['', '', '', '', '', '']
    this.error = null
    this.isLoading = false
  },

  view(vnode) {
    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%', background:'#fff' } }, [
      // Back button
      m('div', { style: { padding:'8px 16px' } }, [
        m('button.btn.btn-ghost.btn-sm', { onclick: () => Router.pop() }, '\u2190 Back'),
      ]),

      // Auth header
      m('div', { style: { padding:'24px 24px 24px', textAlign:'center' } }, [
        m('div', { style: { fontSize:'48px', marginBottom:'16px' } }, '\uD83D\uDCE9'),
        m('h2', { style: { fontSize:'22px', fontWeight:'600', margin:'0 0 4px' } }, 'Verify Code'),
        m('p', { style: { fontSize:'14px', color:'#666', margin:'0' } },
          'We sent a 6-digit code to ' + this.phone),
      ]),

      // OTP inputs
      m('div', { style: { padding:'0 24px', display:'flex', gap:'8px', justifyContent:'center' } },
        this.code.map((digit, i) =>
          m('input.input.input-bordered', {
            type: 'text',
            inputmode: 'numeric',
            maxlength: 1,
            value: digit,
            style: { width:'44px', height:'52px', textAlign:'center', fontSize:'20px', fontWeight:'600' },
            oninput: (e) => {
              this.code[i] = e.target.value.replace(/\D/g, '');
              this.error = null;
              m.redraw();
              // Auto-advance to next
              if (this.code[i] && i < 5) {
                const next = e.target.nextElementSibling;
                if (next) next.focus();
              }
            },
            oncreate: (vnode) => { if (i === 0) vnode.dom.focus(); }
          })
        )
      ),

      this.error ? m('div', { style: { color:'#B3261E', fontSize:'12px', marginTop:'16px', textAlign:'center' } }, this.error) : null,

      // Spacer
      m('div', { style: { flex:1 } }),

      // Verify button
      m('div', { style: { padding:'16px 24px' } }, [
        m('button.btn.btn-primary.w-full', {
          disabled: this.code.some(d => !d) || this.isLoading,
          onclick: () => {
            if (this.code.some(d => !d)) {
              this.error = 'Please enter the complete 6-digit code';
              return;
            }
            this.isLoading = true;
            setTimeout(() => {
              this.isLoading = false;
              // Default to customer grants after OTP verification
              if (Store.session.grants.length === 0) {
                Store.session.grants = GRANT_PRESETS.customer;
              }
              Router.replace('home', {});
            }, 800);
          }
        }, this.isLoading ? 'Verifying…' : 'Verify'),
      ]),

      m('div', { style: { padding:'0 24px 16px', textAlign:'center' } }, [
        m('p', { style: { fontSize:'12px', color:'#999' } }, 'Any 6-digit code works in this prototype'),
      ]),
    ]);
  }
};

Router.registry['auth-otp'] = OTPVerify;
window.OTPVerify = OTPVerify;
