// js/screens/delivery/TaskDetail.js — delivery agent: task detail

const TaskDetail = {
  oninit(vnode) {
    this.taskId = vnode.attrs.taskId
    this.task = TASKS.find(t => t.id === this.taskId)
    this.showAssign = false
    this.showPickup = false
  },

  view(vnode) {
    const t = this.task;
    if (!t) return m('.screen', m(ErrorBanner, { message: 'Task not found' }));

    const canAssign = t.status === 'READY_FOR_PICKUP' && Store.has('fulfillment.task.assign');
    const canPickup = t.status === 'ASSIGNED' && Store.has('fulfillment.task.pickup');
    const canDeliver = t.status === 'PICKED_UP' && Store.has('fulfillment.task.deliver');
    const canFail = ['ASSIGNED', 'PICKED_UP'].includes(t.status) && Store.has('fulfillment.task.fail');

    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%' } }, [
      m(TopBar, { title: 'Task #' + t.id, onBack: () => Router.pop() }),

      m('div', { style: { flex:1, overflowY:'auto', padding:'16px' } }, [
        m('div', { style: { display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'16px' } }, [
          m('div', { style: { fontWeight:'600', fontSize:'16px' } }, 'Status'),
          m(StatusBadge, { status: t.status }),
        ]),

        // Customer + delivery
        m('div.card.bg-base-100.shadow-sm', { style: { padding:'16px', marginBottom:'16px' } }, [
          m('div', { style: { fontWeight:'600', marginBottom:'8px' } }, 'Customer'),
          m('div', t.customer_name),
          m('div', { style: { fontSize:'14px', color:'#666' } }, t.phone),
          m('div', { style: { fontSize:'14px', color:'#666' } }, t.address),
        ]),

        // Items
        m('div.card.bg-base-100.shadow-sm', { style: { padding:'16px', marginBottom:'16px' } }, [
          m('div', { style: { fontWeight:'600', marginBottom:'8px' } }, 'Items'),
          ...t.items.map(item =>
            m('div', { style: { display:'flex', justifyContent:'space-between', padding:'4px 0', fontSize:'14px' } }, [
              m('span', item.name + ' \u00D7 ' + item.qty),
            ])
          ),
          m('div.divider', { style: { margin:'8px 0' } }),
          m('div', { style: { display:'flex', justifyContent:'space-between' } }, [
            m('span', { style: { fontWeight:'600' } }, 'COD Amount'),
            m('span', { style: { fontWeight:'700' } }, formatKES(t.cash_to_collect_minor)),
          ]),
          t.empties_to_return ? m('div', { style: { fontSize:'13px', color:'#666', marginTop:'4px' } }, t.empties_to_return + ' empty cylinders to return') : null,
        ]),

        // Actions
        m('div', { style: { display:'flex', flexDirection:'column', gap:'8px' } }, [
          canAssign ? m('button.btn.btn-primary', {
            onclick: () => { this.showAssign = true; }
          }, 'Assign to Me') : null,
          canPickup ? m('button.btn.btn-primary', {
            onclick: () => { this.showPickup = true; }
          }, '\uD83D\uDE9A Confirm Pickup') : null,
          canDeliver ? m('button.btn.btn-primary', {
            onclick: () => Router.push('delivery-complete', { taskId: t.id })
          }, 'Complete Delivery') : null,
          canFail ? m('button.btn.btn-outline.btn-error', {
            onclick: () => Router.push('delivery-failure', { taskId: t.id })
          }, 'Report Failure') : null,
        ]),
      ]),

      this.showAssign ? m(ConfirmDialog, {
        open: true, title: 'Assign Task?', body: 'Assign task #' + t.id + ' to yourself?',
        confirmLabel: 'Assign', cancelLabel: 'Cancel',
        onConfirm: () => { t.status = 'ASSIGNED'; t.assigned_agent_id = 'USER-002'; this.showAssign = false; },
        onCancel: () => { this.showAssign = false; },
      }) : null,

      this.showPickup ? m(ConfirmDialog, {
        open: true, title: 'Confirm Pickup?', body: 'Confirm you have collected ' + t.items.map(i => i.qty + '\u00D7 ' + i.name).join(', ') + '?',
        confirmLabel: 'Confirm', cancelLabel: 'Cancel',
        onConfirm: () => { t.status = 'PICKED_UP'; this.showPickup = false; },
        onCancel: () => { this.showPickup = false; },
      }) : null,
    ]);
  }
};

Router.registry['task-detail'] = TaskDetail;
window.TaskDetail = TaskDetail;
