var TaskQueue = {
  oninit: function() {
    this.isLoading = true;
    this.tasks = [];
    var self = this;
    setTimeout(function() {
      self.tasks = MockData.TASKS.filter(function(t) { return t.status === 'READY_FOR_PICKUP' && !t.assigned_agent_id; });
      self.isLoading = false;
      m.redraw();
    }, 400);
  },
  view: function() {
    var self = this;
    return m('.screen', [
      m(TopBar, { title: 'Task Queue' }),
      m('.screen-body', [
        self.isLoading ? m(SkeletonList, { count: 3 })
        : self.tasks.length === 0
          ? m(EmptyState, { title: 'No tasks available right now.', icon: 'list' })
          : m('div', self.tasks.map(function(t) {
              return m('.card-row', { onclick: function() { Router.push('task-detail', { task: t }); } }, [
                m('.row-content', [
                  m('.row-title', 'Task ' + t.id.substr(0, 8)),
                  m('.row-subtitle', 'Order ref: ' + (t.order_id ? t.order_id.substr(0, 8) : '') + ' · ' + t.locality + ', ' + t.city)
                ]),
                m('.row-end', [
                  m('span', { style: { fontSize: '12px', color: '#999' } }, new Date(t.created_at).toLocaleDateString()),
                  m(StatusBadge, { status: t.status })
                ])
              ]);
            }))
      ])
    ]);
  }
};
