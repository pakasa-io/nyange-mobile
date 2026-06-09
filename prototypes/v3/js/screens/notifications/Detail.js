// js/screens/notifications/Detail.js — notification detail

const NotificationDetail = {
  oninit(vnode) {
    this.notifId = vnode.attrs.notifId
    this.notif = NOTIFICATIONS.find(n => n.id === this.notifId)
  },

  view(vnode) {
    const n = this.notif;
    if (!n) return m('.screen', m(ErrorBanner, { message: 'Notification not found' }));

    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%' } }, [
      m(TopBar, { title: n.title, onBack: () => Router.pop() }),

      m('div', { style: { padding:'16px' } }, [
        m('div.card.bg-base-100.shadow-sm', { style: { padding:'16px', marginBottom:'16px' } }, [
          m('div', { style: { fontSize:'12px', color:'#999', marginBottom:'8px' } }, n.type.replace(/_/g, ' ')),
          m('div', { style: { fontSize:'14px', lineHeight:'1.6' } }, n.body),
          m('div', { style: { fontSize:'12px', color:'#999', marginTop:'12px' } }, new Date(n.created_at).toLocaleString()),
        ]),
      ]),
    ]);
  }
};

Router.registry['notification-detail'] = NotificationDetail;
window.NotificationDetail = NotificationDetail;
