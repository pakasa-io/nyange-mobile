// js/screens/profile/MyProfile.js — user profile screen

const MyProfile = {
  oninit(vnode) {
    this.editing = false
    this.editName = Store.session.displayName
    this.editPhone = Store.session.phone
  },

  view(vnode) {
    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%' } }, [
      m(TopBar, { title: 'Profile' }),

      m('div', { style: { padding:'16px' } }, [
        // Avatar + name
        m('div', { style: { display:'flex', flexDirection:'column', alignItems:'center', padding:'24px 0' } }, [
          m('div.avatar', [
            m('div', { style: { width:'80px', borderRadius:'50%', background:'#6750A4', color:'#fff', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'32px', fontWeight:'600', height:'80px' } },
              Store.session.displayName.charAt(0).toUpperCase())
          ]),
          this.editing ? null : m('div', { style: { fontSize:'20px', fontWeight:'600', marginTop:'12px' } }, Store.session.displayName),
          this.editing ? null : m('div', { style: { fontSize:'14px', color:'#666' } }, Store.session.phone),
        ]),

        // Edit form
        this.editing ? m('div.card.bg-base-100.shadow-sm', { style: { padding:'16px', marginBottom:'16px' } }, [
          m('label.form-control', { style: { marginBottom:'12px' } }, [
            m('div.label', m('span.label-text', 'Display Name')),
            m('input.input.input-bordered', {
              value: this.editName,
              oninput: (e) => { this.editName = e.target.value; }
            }),
          ]),
          m('label.form-control', { style: { marginBottom:'12px' } }, [
            m('div.label', m('span.label-text', 'Phone')),
            m('input.input.input-bordered', {
              value: this.editPhone,
              oninput: (e) => { this.editPhone = e.target.value; }
            }),
          ]),
          m('div', { style: { display:'flex', gap:'8px' } }, [
            m('button.btn.btn-primary', {
              onclick: () => {
                Store.session.displayName = this.editName;
                Store.session.phone = this.editPhone;
                this.editing = false;
              }
            }, 'Save'),
            m('button.btn.btn-ghost', {
              onclick: () => {
                this.editName = Store.session.displayName;
                this.editPhone = Store.session.phone;
                this.editing = false;
              }
            }, 'Cancel'),
          ]),
        ]) : null,

        // Info
        m('div.card.bg-base-100.shadow-sm', { style: { padding:'16px', marginBottom:'16px' } }, [
          m('div', { style: { fontWeight:'600', marginBottom:'8px' } }, 'Account'),
          m('div', { style: { fontSize:'14px', padding:'4px 0' } }, m('strong', 'User ID: '), Store.session.userId),
          m('div', { style: { fontSize:'14px', padding:'4px 0' } }, m('strong', 'Outlet: '), Store.session.outletId),
        ]),

        // Permissions
        m('div.card.bg-base-100.shadow-sm', { style: { padding:'16px', marginBottom:'16px' } }, [
          m('div', { style: { fontWeight:'600', marginBottom:'8px' } }, 'Permissions'),
          Store.session.grants.length === 0
            ? m('div', { style: { fontSize:'14px', color:'#999' } }, 'No permissions loaded')
            : m('div', { style: { display:'flex', flexWrap:'wrap', gap:'4px' } },
                Store.session.grants.map(g =>
                  m('span.badge.badge-sm.badge-outline', g.replace(/\./g, ' '))
                )
              ),
        ]),

        // Actions
        m('div', { style: { display:'flex', flexDirection:'column', gap:'8px' } }, [
          !this.editing ? m('button.btn.btn-outline', {
            onclick: () => { this.editing = true; }
          }, 'Edit Profile') : null,
          m('button.btn.btn-outline.btn-error', {
            onclick: () => {
              Store.session.grants = [];
              Store.cart = [];
              Router.replace('auth-phone', {});
            }
          }, 'Sign Out'),
        ]),
      ]),
    ]);
  }
};

Router.registry['profile-my'] = MyProfile;
window.MyProfile = MyProfile;
