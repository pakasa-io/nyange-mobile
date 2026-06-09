var ReconcileEmpties = {
  oninit: function(vnode) {
    this.task = vnode.attrs.task;
    this.isLoading = false;
  },
  view: function(vnode) {
    var self = this;
    var t = self.task;
    if (!t) return m('.screen', [m(TopBar, { title: 'Reconcile' }), m('.screen-body', [m('p', 'Not found.')])]);
    return m('.screen', [
      m(TopBar, { title: 'Reconcile Empty Returns' }),
      m('.screen-body', [
        m('h3', 'Returned Empties for ' + (t.order_no || 'Task ' + t.id.substr(0,8))),
        m('p', { style: { color: '#666', fontSize: '13px' } }, 'Customer: ' + t.customer_name),
        m('p', { style: { color: '#666', fontSize: '13px' } }, 'Empties to return: ' + t.empties_to_return),
        (t.items || []).map(function(i) {
          return m('wa-card', { style: { marginBottom: '8px', padding: '12px' } }, [
            m('.row-title', 'Issued: ' + i.name + ' (' + i.size + ' × ' + i.qty + ')'),
            m('select', { style: { width: '100%', marginTop: '8px', padding: '8px', border: '1px solid #ddd', borderRadius: '6px' } }, [
              m('option', { value: '' }, 'Returned vendor'),
              MockData.VENDORS.filter(function(v) { return v.status === 'ACTIVE'; }).map(function(v) { return m('option', { value: v.id }, v.name); })
            ])
          ]);
        }),
        m('wa-button', { appearance: 'filled', style: { width: '100%', marginTop: '16px' }, loading: self.isLoading, onclick: function() {
          self.isLoading = true;
          setTimeout(function() { self.isLoading = false; Router.pop(); m.redraw(); }, 500);
        } }, 'Reconcile All')
      ])
    ]);
  }
};
