var NotificationsInbox = {
  oninit: function() {
    this.isLoading = true;
    this.notifications = [];
    var self = this;
    setTimeout(function() {
      self.notifications = MockData.NOTIFICATIONS.slice();
      self.isLoading = false;
      m.redraw();
    }, 400);
  },
  view: function() {
    var self = this;
    return m('.screen', [
      m(TopBar, { title: 'Notifications' }),
      m('.screen-body', [
        self.isLoading ? m(SkeletonList, { count: 4 })
        : self.notifications.length === 0
          ? m(EmptyState, { title: 'No notifications yet.', icon: 'bell' })
          : m('div', self.notifications.map(function(n) {
              var unread = !n.read;
              return m('.card-row', { onclick: function() {
                n.read = true;
                Router.push('notification-detail', { notification: n });
              } }, [
                unread ? m('span', { style: { width: '8px', height: '8px', borderRadius: '50%', background: '#2563eb', marginRight: '8px', flexShrink: 0 } }) : null,
                m('.row-content', [
                  m('.row-title', { style: { fontWeight: unread ? 600 : 400 } }, n.title),
                  m('.row-subtitle', new Date(n.created_at).toLocaleDateString())
                ])
              ]);
            }))
      ])
    ]);
  }
};
