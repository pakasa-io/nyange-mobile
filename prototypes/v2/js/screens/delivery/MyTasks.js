var MyTasks = {
  oninit: function() {
    this.isLoading = true;
    this.tasks = [];
    var self = this;
    setTimeout(function() {
      self.tasks = MockData.TASKS.filter(function(t) { return t.status === 'ASSIGNED' || t.status === 'PICKED_UP'; });
      self.isLoading = false;
      m.redraw();
    }, 400);
  },
  view: function() {
    var self = this;
    return m('.screen', [
      m(TopBar, { title: 'My Tasks' }),
      m('.screen-body', [
        self.isLoading ? m(SkeletonList, { count: 3 })
        : self.tasks.length === 0
          ? m(EmptyState, { title: 'No active tasks.', icon: 'truck', body: 'Check the Task Queue for available deliveries.', action: { label: 'View Task Queue', onclick: function() { Router.setTab('task-queue', 'task-queue'); } } })
          : m('div', self.tasks.map(function(t) {
              return m('.card-row', { onclick: function() { Router.push('task-detail', { task: t }); } }, [
                m('.row-content', [
                  m('.row-title', 'Task ' + t.id.substr(0, 8)),
                  m('.row-subtitle', t.locality + ', ' + t.city)
                ]),
                m('.row-end', [m(StatusBadge, { status: t.status })])
              ]);
            }))
      ])
    ]);
  }
};
