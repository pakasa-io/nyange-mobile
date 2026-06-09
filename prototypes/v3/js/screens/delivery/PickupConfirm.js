// js/screens/delivery/PickupConfirm.js — delivery agent: pickup confirmation

const PickupConfirm = {
  oninit(vnode) {
    this.taskId = vnode.attrs.taskId
    this.task = TASKS.find(t => t.id === this.taskId)
  },

  view(vnode) {
    const t = this.task;
    if (!t) return m('.screen', m(ErrorBanner, { message: 'Task not found' }));

    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%', background:'#fff' } }, [
      m('div', { style: { flex:1, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', padding:'32px', textAlign:'center' } }, [
        m('div', { style: { fontSize:'72px', marginBottom:'16px' } }, '\u2705'),
        m('h2', 'Pickup Confirmed!'),
        m('p', { style: { color:'#666', marginBottom:'24px' } }, 'Task #' + t.id + ' — you can now proceed with delivery.'),
      ]),

      m('div', { style: { padding:'16px' } }, [
        m('button.btn.btn-primary.w-full', { onclick: () => Router.pop() }, 'Back to Task'),
      ]),
    ]);
  }
};

Router.registry['pickup-confirm'] = PickupConfirm;
window.PickupConfirm = PickupConfirm;
