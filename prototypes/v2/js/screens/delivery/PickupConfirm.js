var PickupConfirm = {
  oninit: function(vnode) {
    this.task = vnode.attrs.task;
    this.isLoading = false;
  },
  view: function(vnode) {
    var self = this;
    var t = self.task;
    if (!t) return m('.screen', [m(TopBar, { title: 'Pickup' }), m('.screen-body', [m('p', 'Task not found.')])]);
    return m('.screen', [
      m(TopBar, { title: 'Confirm Pickup' }),
      m('.screen-body', [
        m('wa-alert', { variant: 'info' }, 'Physically collect all cylinders from the outlet before confirming.'),
        m('.detail-section', [
          m('h3', 'Items to Collect'),
          (t.items || []).map(function(i) {
            return m('.card-row', [
              m('.row-content', [m('.row-title', i.name), m('.row-subtitle', i.size + ' × ' + i.qty)]),
            ]);
          })
        ]),
        m('wa-button', { appearance: 'filled', style: { width: '100%', marginTop: '16px' }, loading: self.isLoading, onclick: function() {
          self.isLoading = true;
          setTimeout(function() {
            self.isLoading = false;
            t.status = 'PICKED_UP';
            Router.pop();
            m.redraw();
          }, 500);
        } }, 'I Have Collected the Cylinders')
      ])
    ]);
  }
};
