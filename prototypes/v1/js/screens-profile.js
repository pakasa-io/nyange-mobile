window.App = window.App || {};

window.App.ScreensProfile = (function() {
  var COPY = window.App.COPY;
  var Data = window.App.Data;
  var State = window.App.State;
  var Components = window.App.Components;
  var Layouts = window.App.Layouts;

  function MyProfile() {
    var user = null;
    var is_loading = true;
    var has_error = false;
    var error_msg = '';
    var is_editing = false;
    var edit_name = '';
    var edit_phone = '';
    var is_saving = false;
    var save_error = '';
    var version = 0;
    var signout_dialog_visible = false;

    function loadProfile() {
      is_loading = true;
      has_error = false;
      error_msg = '';
      Data.apiStub('GET /me').then(function(res) {
        if (res.status === 200) {
          user = res.data;
          version = user.version || 0;
        } else {
          has_error = true;
          error_msg = COPY.common.error.server;
        }
        is_loading = false;
        if (typeof m !== 'undefined') m.redraw();
      }).catch(function() {
        has_error = true;
        error_msg = COPY.common.error.network;
        is_loading = false;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    function enterEdit() {
      edit_name = user.display_name || '';
      edit_phone = user.phone || '';
      is_editing = true;
      save_error = '';
    }

    function cancelEdit() {
      is_editing = false;
      save_error = '';
    }

    function saveProfile() {
      if (!edit_name.trim() || !edit_phone.trim()) {
        save_error = 'Name and phone are required.';
        m.redraw();
        return;
      }
      is_saving = true;
      save_error = '';
      Data.apiStub('GET /me').then(function() {
        is_saving = false;
        user.display_name = edit_name.trim();
        user.phone = edit_phone.trim();
        is_editing = false;
        if (typeof m !== 'undefined') m.redraw();
      }).catch(function() {
        is_saving = false;
        save_error = COPY.common.error.network;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    function handleSignOut() {
      signout_dialog_visible = true;
    }

    function confirmSignOut() {
      State.clearAuth();
      m.route.set('/login');
    }

    function cancelSignOut() {
      signout_dialog_visible = false;
    }

    function renderSkeleton() {
      return m(Layouts.DefaultMobileLayout, {
        header: m('div', { class: 'page-title' }, COPY.profile.title),
        body: m('div', { class: 'vstack gap-sm' }, [
          m('div', { class: 'skeleton-card', style: { height: '120px' } }),
          m('div', { class: 'skeleton-card', style: { height: '80px' } }),
          m('div', { class: 'skeleton-card', style: { height: '60px' } })
        ])
      });
    }

    function renderError() {
      return m(Layouts.DefaultMobileLayout, {
        header: m('div', { class: 'page-title' }, COPY.profile.title),
        body: m(Components.ErrorBanner, {
          message: error_msg,
          retryAction: loadProfile,
          retryLabel: COPY.common.retry
        })
      });
    }

    function renderProfileCard() {
      return m('div', { class: 'card', style: { padding: '20px' } }, [
        m('div', { class: 'hstack items-center', style: { gap: '16px', marginBottom: '20px' } }, [
          m('div', {
            style: {
              width: '64px', height: '64px', borderRadius: '50%',
              background: 'linear-gradient(135deg, #0052CC, #00B8D9)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: '#fff', fontSize: '24px', fontWeight: '700', flexShrink: '0'
            }
          }, (user.display_name || 'U').charAt(0).toUpperCase()),
          m('div', { class: 'vstack gap-xs' }, [
            m('div', { style: { fontSize: '20px', fontWeight: '700', color: '#172B4D' } }, user.display_name),
            m('div', { class: 'hstack gap-xs items-center' }, [
              m('span', { style: { fontSize: '14px', color: '#5E6C84' } }, user.phone),
              user.phone_verified ? m(Components.StatusBadge, { status: 'ACTIVE', color: 'green', label: COPY.profile.phone_verified }) : null
            ])
          ])
        ]),
        m('div', { class: 'divider', style: { margin: '0 0 16px 0' } }),
        m('div', { class: 'hstack justify-between items-center' }, [
          m('span', { style: { fontSize: '14px', color: '#5E6C84' } }, COPY.profile.status),
          m(Components.StatusBadge, { status: user.status || 'ACTIVE', label: Components.mapStatusLabel(user.status || 'ACTIVE') })
        ])
      ]);
    }

    function renderEditForm() {
      return m('div', { class: 'vstack gap-lg' }, [
        m('div', { class: 'card', style: { padding: '20px' } }, [
          m('div', { class: 'vstack gap-md' }, [
            m('div', {}, [
              m('label', {
                style: {
                  fontSize: '13px', fontWeight: '600', color: '#5E6C84',
                  display: 'block', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.5px'
                }
              }, COPY.profile.display_name),
              m('input', {
                type: 'text',
                value: edit_name,
                oninput: function(e) { edit_name = e.target.value; save_error = ''; },
                style: {
                  width: '100%', padding: '14px 16px', borderRadius: '10px',
                  border: '1.5px solid #DFE1E6', fontSize: '16px', outline: 'none',
                  boxSizing: 'border-box', color: '#172B4D', background: '#FAFBFC'
                }
              })
            ]),
            m('div', {}, [
              m('label', {
                style: {
                  fontSize: '13px', fontWeight: '600', color: '#5E6C84',
                  display: 'block', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.5px'
                }
              }, COPY.profile.phone),
              m('input', {
                type: 'tel',
                value: edit_phone,
                oninput: function(e) { edit_phone = e.target.value; save_error = ''; },
                style: {
                  width: '100%', padding: '14px 16px', borderRadius: '10px',
                  border: '1.5px solid #DFE1E6', fontSize: '16px', outline: 'none',
                  boxSizing: 'border-box', color: '#172B4D', background: '#FAFBFC'
                }
              })
            ])
          ])
        ]),
        save_error ? m(Components.ErrorBanner, {
          message: save_error,
          dismissable: true,
          ondismiss: function() { save_error = ''; }
        }) : null,
        m('div', { class: 'hstack gap-sm' }, [
          m('button', {
            style: {
              flex: 1, padding: '14px 20px', borderRadius: '8px', border: '1px solid #DFE1E6',
              background: '#fff', color: '#172B4D', fontSize: '15px', fontWeight: '600', cursor: 'pointer'
            },
            onclick: cancelEdit
          }, COPY.common.cancel),
          m('button', {
            disabled: is_saving || !edit_name.trim() || !edit_phone.trim(),
            style: {
              flex: 1, padding: '14px 20px', borderRadius: '8px', border: 'none',
              background: (is_saving || !edit_name.trim() || !edit_phone.trim()) ? '#DFE1E6' : '#0052CC',
              color: (is_saving || !edit_name.trim() || !edit_phone.trim()) ? '#97A0AF' : '#fff',
              fontSize: '15px', fontWeight: '600', cursor: (is_saving || !edit_name.trim() || !edit_phone.trim()) ? 'default' : 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px'
            },
            onclick: saveProfile
          }, is_saving ? 'Saving\u2026' : COPY.profile.save)
        ])
      ]);
    }

    function renderSignOutSection() {
      return m('div', { class: 'vstack', style: { marginTop: '16px' } }, [
        m('button', {
          onclick: handleSignOut,
          style: {
            width: '100%', padding: '14px 20px', borderRadius: '8px', border: 'none',
            background: '#DE350B', color: '#fff', fontSize: '15px', fontWeight: '600', cursor: 'pointer'
          }
        }, COPY.profile.sign_out)
      ]);
    }

    return {
      oninit: function() { loadProfile(); },
      view: function() {
        if (is_loading) return renderSkeleton();
        if (has_error) return renderError();
        if (!user) return renderError();

        var header = m('div', { class: 'page-header' }, [
          m('div', { class: 'page-title' }, COPY.profile.title)
        ]);

        var body = m('div', { class: 'vstack gap-lg' }, [
          renderProfileCard(),
          is_editing ? renderEditForm() : m('button', {
            style: {
              width: '100%', padding: '14px 20px', borderRadius: '8px', border: '1px solid #0052CC',
              background: '#fff', color: '#0052CC', fontSize: '15px', fontWeight: '600', cursor: 'pointer'
            },
            onclick: enterEdit
          }, COPY.profile.edit),
          !is_editing ? renderSignOutSection() : null
        ]);

        var overlay = signout_dialog_visible ? m(Components.ConfirmationDialog, {
          open: true,
          title: COPY.profile.sign_out,
          message: 'Are you sure you want to sign out?',
          confirmLabel: COPY.profile.sign_out,
          cancelLabel: COPY.common.cancel,
          destructive: true,
          onConfirm: confirmSignOut,
          onCancel: cancelSignOut
        }) : null;

        return m(Layouts.DefaultMobileLayout, {
          header: header,
          body: body,
          footer: m(Layouts.TabShell),
          overlay: overlay
        });
      }
    };
  }

  return {
    MyProfile: MyProfile
  };
})();
