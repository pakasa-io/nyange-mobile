var TaskDetail = {
  oninit: function(vnode) {
    this.task = vnode.attrs.task;
    this.assignOpen = false;
    this.isLoading = false;
  },
  view: function(vnode) {
    var self = this;
    var t = self.task;
    if (!t) return m('.screen', [m(TopBar, { title: 'Task' }), m('.screen-body', [m('p', 'Task not found.')])]);
    var showFullAddr = t.status === 'PICKED_UP';
    var canAssign = t.status === 'READY_FOR_PICKUP';
    var canPickup = t.status === 'READY_FOR_PICKUP' || t.status === 'ASSIGNED';
    var canComplete = t.status === 'PICKED_UP';
    var canFail = t.status === 'PICKED_UP';
    var isTerminal = ['DELIVERED', 'FAILED', 'CANCELLED'].indexOf(t.status) !== -1;

    return m('.screen', [
      m(TopBar, { title: 'Task Detail' }),
      m('.screen-body', [
        m('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' } }, [
          m('h2', { style: { margin: 0 } }, 'Task ' + t.id.substr(0, 8)),
          m(StatusBadge, { status: t.status })
        ]),
        m('.detail-section', [
          m('h3', 'Order Items'),
          (t.items || []).map(function(i) {
            return m('.card-row', [
              m('.row-content', [m('.row-title', i.name), m('.row-subtitle', i.size + ' × ' + i.qty)]),
            ]);
          })
        ]),
        m('.detail-section', [
          m('h3', 'Delivery Address'),
          showFullAddr
            ? m('div', [
                m('.detail-row', [m('.detail-label', 'Customer'), m('.detail-value', t.customer_name)]),
                m('.detail-row', [m('.detail-label', 'Phone'), m('.detail-value', t.phone)]),
                m('.detail-row', [m('.detail-label', 'Address'), m('.detail-value', t.address)]),
              ])
            : m('p', { style: { color: '#999', fontSize: '13px' } }, 'Full address available after pickup.')
        ]),
        showFullAddr ? m('.detail-row', [m('.detail-label', 'COD Amount'), m('.detail-value', { style: { fontWeight: 700 } }, 'KES ' + (t.cash_to_collect_minor / 100).toFixed(2))]) : null,

        isTerminal ? null : m('div', { style: { marginTop: '16px' } }, [
          canAssign ? m('wa-button', { appearance: 'filled', style: { width: '100%', marginBottom: '8px' }, onclick: function() { self.assignOpen = true; } }, 'Assign to Me') : null,
          canPickup ? m('wa-button', { appearance: 'filled', style: { width: '100%', marginBottom: '8px' }, onclick: function() { Router.push('pickup-confirm', { task: t }); } }, 'Confirm Pickup') : null,
          canComplete ? m('wa-button', { appearance: 'filled', style: { width: '100%', marginBottom: '8px' }, onclick: function() { Router.push('delivery-complete', { task: t }); } }, 'Complete Delivery') : null,
          canFail ? m('wa-button', { appearance: 'outlined', style: { width: '100%', '--wa-color-primary-600': '#dc2626' }, onclick: function() { Router.push('delivery-failure', { task: t }); } }, 'Report Failure') : null,
        ]),

        m(ConfirmDialog, {
          open: self.assignOpen,
          title: 'Assign this task to yourself?',
          body: 'The task will be removed from the shared queue.',
          confirmLabel: 'Assign',
          onCancel: function() { self.assignOpen = false; },
          onConfirm: function() {
            self.assignOpen = false;
            t.status = 'ASSIGNED';
            t.assigned_agent_id = Store.session.userId;
          }
        })
      ])
    ]);
  }
};
