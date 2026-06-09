// js/screens/cash/ReconcileEmpties.js — reconcile empty cylinder returns

const ReconcileEmpties = {
  oninit(vnode) {
    this.taskId = vnode.attrs.taskId
    this.task = TASKS.find(t => t.id === this.taskId)
    this.isSubmitting = false
  },

  view(vnode) {
    const t = this.task;
    if (!t) return m('.screen', m(ErrorBanner, { message: 'Task not found' }));

    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%' } }, [
      m(TopBar, { title: 'Reconcile Empties', onBack: () => Router.pop() }),

      m('div', { style: { flex:1, overflowY:'auto', padding:'16px' } }, [
        m('div.card.bg-base-100.shadow-sm', { style: { padding:'16px', marginBottom:'16px' } }, [
          m('div', { style: { fontWeight:'600', marginBottom:'4px' } }, 'Task #' + t.id),
          m('div', { style: { fontSize:'14px', color:'#666' } }, t.customer_name + ' \u00B7 ' + t.address),
        ]),

        m('div.card.bg-base-100.shadow-sm', { style: { padding:'16px', marginBottom:'16px' } }, [
          m('div', { style: { fontWeight:'600', marginBottom:'8px' } }, 'Empty Cylinders'),
          m('div', { style: { fontSize:'14px' } }, 'Expected returns: ' + (t.empties_to_return || 0)),
          m('div.divider', { style: { margin:'12px 0' } }),
          ...t.items.map(item =>
            m('div', { style: { display:'flex', justifyContent:'space-between', padding:'4px 0', fontSize:'14px' } }, [
              m('span', item.name + ' \u00D7 ' + item.qty),
              m('span', item.qty + ' empties expected'),
            ])
          ),
        ]),
      ]),

      m('div', { style: { padding:'16px' } }, [
        m('button.btn.btn-primary.w-full', {
          disabled: this.isSubmitting,
          onclick: () => {
            this.isSubmitting = true;
            setTimeout(() => {
              this.isSubmitting = false;
              Router.pop();
            }, 600);
          }
        }, this.isSubmitting ? 'Reconciling…' : 'Confirm Reconciliation'),
      ]),
    ]);
  }
};

Router.registry['cash-reconcile-empties'] = ReconcileEmpties;
window.ReconcileEmpties = ReconcileEmpties;
