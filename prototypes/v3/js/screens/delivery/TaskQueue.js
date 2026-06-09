// js/screens/delivery/TaskQueue.js — delivery agent: available tasks

const TaskQueue = {
  oninit(vnode) {
    this.isLoading = true
    this.tasks = []
    this.load()
  },

  load() {
    this.isLoading = true
    m.redraw()
    setTimeout(() => {
      this.tasks = TASKS.filter(t => t.status === 'READY_FOR_PICKUP')
      this.isLoading = false
      m.redraw()
    }, 400)
  },

  view(vnode) {
    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%' } }, [
      m(TopBar, { title: 'Task Queue' }),

      m('div', { style: { flex:1, overflowY:'auto', padding:'16px' } }, [
        this.isLoading
          ? m(SkeletonList)
          : this.tasks.length === 0
            ? m(EmptyState, { icon: '\uD83D\uDCCB', title: 'No tasks available', body: 'Tasks will appear here when orders are ready for pickup' })
            : this.tasks.map(task =>
                m('div.card.bg-base-100.shadow-sm', {
                  style: { padding:'12px', marginBottom:'8px', cursor:'pointer' },
                  onclick: () => Router.push('task-detail', { taskId: task.id })
                }, [
                  m('div', { style: { display:'flex', justifyContent:'space-between', alignItems:'flex-start' } }, [
                    m('div', [
                      m('div', { style: { fontWeight:'600' } }, '#' + task.id),
                      m('div', { style: { fontSize:'13px', color:'#666' } }, task.items.map(i => i.name + ' \u00D7 ' + i.qty).join(', ')),
                      m('div', { style: { fontSize:'13px' } }, formatKES(task.cash_to_collect_minor)),
                    ]),
                    m(StatusBadge, { status: task.status }),
                  ]),
                ])
              ),
      ]),
    ]);
  }
};

Router.registry['task-queue'] = TaskQueue;
window.TaskQueue = TaskQueue;
