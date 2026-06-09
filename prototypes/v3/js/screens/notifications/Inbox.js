// js/screens/notifications/Inbox.js — notification list

const NotificationsInbox = {
  oninit(vnode) {
    this.isLoading = true
    this.notifications = []
    this.load()
  },

  load() {
    this.isLoading = true
    m.redraw()
    setTimeout(() => {
      this.notifications = [...NOTIFICATIONS]
      this.isLoading = false
      m.redraw()
    }, 400)
  },

  view(vnode) {
    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%' } }, [
      m(TopBar, { title: 'Notifications' }),

      m('div', { style: { flex:1, overflowY:'auto', padding:'16px' } }, [
        this.isLoading ? m(SkeletonList)
          : this.notifications.length === 0
            ? m(EmptyState, { icon: '\uD83D\uDD14', title: 'No notifications' })
            : this.notifications.map(n =>
                m('div.card.bg-base-100.shadow-sm', {
                  style: { padding:'12px', marginBottom:'8px', cursor:'pointer', opacity: n.read ? 0.6 : 1 },
                  onclick: () => {
                    n.read = true;
                    Store.notificationCount = NOTIFICATIONS.filter(x => !x.read).length;
                    Router.push('notification-detail', { notifId: n.id });
                  }
                }, [
                  m('div', { style: { display:'flex', gap:'8px', alignItems:'flex-start' } }, [
                    n.read ? null : m('span.badge.badge-error.badge-xs', { style: { marginTop:'4px', flexShrink:0 } }),
                    m('div', [
                      m('div', { style: { fontWeight:n.read ? '400' : '600', fontSize:'14px' } }, n.title),
                      m('div', { style: { fontSize:'12px', color:'#666' } }, n.body),
                      m('div', { style: { fontSize:'11px', color:'#999', marginTop:'4px' } }, new Date(n.created_at).toLocaleString()),
                    ]),
                  ]),
                ])
              ),
      ]),
    ]);
  }
};

Router.registry['notifications-inbox'] = NotificationsInbox;
window.NotificationsInbox = NotificationsInbox;
