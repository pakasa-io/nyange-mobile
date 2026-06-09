var NotificationDetail = {
  oninit: function(vnode) {
    this.notification = vnode.attrs.notification;
  },
  view: function(vnode) {
    var n = this.notification;
    if (!n) return m('.screen', [m(TopBar, { title: 'Notification' }), m('.screen-body', [m('p', 'Not found.')])]);
    return m('.screen', [
      m(TopBar, { title: 'Notification' }),
      m('.screen-body', [
        m('h2', { style: { marginTop: 0 } }, n.title),
        m('p', { style: { color: '#666', fontSize: '13px', marginBottom: '16px' } }, new Date(n.created_at).toLocaleString()),
        m('wa-divider'),
        m('p', { style: { fontSize: '15px', lineHeight: 1.5 } }, n.body),
      ])
    ]);
  }
};
