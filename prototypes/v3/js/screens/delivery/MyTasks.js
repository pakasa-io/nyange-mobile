// js/screens/delivery/MyTasks.js — delivery agent: assigned tasks

const MyTasks = {
  oninit(vnode) {
    this.isLoading = true
    this.tasks = []
    this.load()
  },

  load() {
    this.isLoading = true
    m.redraw()
    setTimeout(() => {
      this.tasks = TASKS.filter(t => t.assigned_agent_id === 'USER-002' && !['DELIVERED', 'FAILED', 'CANCELLED'].includes(t.status))
      this.isLoading = false
      m.redraw()
    }, 400)
  },

  view(vnode) {
    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%' } }, [
      m(TopBar, { title: 'My Tasks' }),

      m('div', { style: { flex:1, overflowY:'auto', padding:'16px' } }, [
        this.isLoading
          ? m(SkeletonList)
          : this.tasks.length === 0
            ? m(EmptyState, { icon: '\uD83D\uDE9A', title: 'No tasks assigned', body: 'Check the task queue for available deliveries' })
            : this.tasks.map(task =>
                m('div.card.bg-base-100.shadow-sm', {
                  style: { padding:'12px', marginBottom:'8px', cursor:'pointer' },
                  onclick: () => Router.push('task-detail', { taskId: task.id })
                }, [
                  m('div', { style: { display:'flex', justifyContent:'space-between', alignItems:'flex-start' } }, [
                    m('div', [
                      m('div', { style: { fontWeight:'600' } }, '#' + task.id + ' \u00B7 ' + task.customer_name),
                      m('div', { style: { fontSize:'13px', color:'#666' } }, task.address),
                      m('div', { style: { fontSize:'13px' } }, formatKES(task.cash_to_collect_minor) + ' COD'),
                    ]),
                    m(StatusBadge, { status: task.status }),
                  ]),
                ])
              ),
      ]),
    ]);
  }
};

Router.registry['my-tasks'] = MyTasks;
window.MyTasks = MyTasks;
