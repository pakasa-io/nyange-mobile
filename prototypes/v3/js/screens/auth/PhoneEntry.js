// js/screens/auth/PhoneEntry.js — auth screen: phone number entry

const PhoneEntry = {
  oninit(vnode) {
    this.phone = ''
    this.error = null
    this.isLoading = false
  },

  view(vnode) {
    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%', background:'#fff' } }, [
      // Auth header
      m('div', { style: { padding:'32px 24px 24px', textAlign:'center' } }, [
        m('div', { style: { fontSize:'48px', marginBottom:'16px' } }, '\uD83D\uDD15'),
        m('h2', { style: { fontSize:'22px', fontWeight:'600', margin:'0 0 4px' } }, 'Welcome to Nyange'),
        m('p', { style: { fontSize:'14px', color:'#666', margin:'0' } }, 'Enter your phone number to continue'),
      ]),

      // Phone input
      m('div', { style: { padding:'0 24px' } }, [
        m('label', { style: { display:'block', fontSize:'14px', fontWeight:'500', marginBottom:'6px' } }, 'Phone Number'),
        m('input.input.input-bordered.w-full', {
          type: 'tel',
          placeholder: '+254 712 345 678',
          value: this.phone,
          oninput: (e) => { this.phone = e.target.value; this.error = null; },
          style: { fontSize:'16px' }
        }),
        this.error ? m('div', { style: { color:'#B3261E', fontSize:'12px', marginTop:'8px' } }, this.error) : null,
      ]),

      // Spacer
      m('div', { style: { flex:1 } }),

      // Continue button
      m('div', { style: { padding:'16px 24px' } }, [
        m('button.btn.btn-primary.w-full', {
          disabled: this.phone.length < 10 || this.isLoading,
          onclick: () => {
            if (this.phone.length < 10) {
              this.error = 'Please enter a valid phone number';
              return;
            }
            this.isLoading = true;
            setTimeout(() => {
              this.isLoading = false;
              Router.push('auth-otp', { phone: this.phone });
            }, 600);
          }
        }, this.isLoading ? 'Sending code…' : 'Continue'),
      ]),

      // No grants? Show dev hint
      m('div', { style: { padding:'0 24px 16px', textAlign:'center' } }, [
        m('p', { style: { fontSize:'12px', color:'#999' } }, 'Use the \u2699 Dev Panel to pick a role'),
      ]),
    ]);
  }
};

Router.registry['auth-phone'] = PhoneEntry;
window.PhoneEntry = PhoneEntry;
