var AdminOutletsList = {
  oninit: function() {
    this.isLoading = true;
    this.outlets = [];
    var self = this;
    setTimeout(function() {
      self.outlets = MockData.OUTLETS.slice();
      self.isLoading = false;
      m.redraw();
    }, 400);
  },
  view: function() {
    var self = this;
    return m('.screen', [
      m(TopBar, { title: 'Outlets' }),
      m('.screen-body', { style: { position: 'relative' } }, [
        self.isLoading ? m(SkeletonList, { count: 4 })
        : self.outlets.length === 0
          ? m(EmptyState, { title: 'No outlets found.', icon: 'store' })
          : m('div', self.outlets.map(function(o) {
              return m('.card-row', { onclick: function() { Router.push('admin-outlet-detail', { outlet: o }); } }, [
                m('.row-content', [
                  m('.row-title', o.name),
                  m('.row-subtitle', o.code + ' · ' + (o.city || '-'))
                ]),
                m('.row-end', [m(StatusBadge, { status: o.status })])
              ]);
            }))
      ]),
      m('wa-button', { appearance: 'filled', style: { position: 'absolute', bottom: '16px', right: '16px', borderRadius: '50%', width: '48px', height: '48px', minWidth: '48px', padding: 0, fontSize: '24px', zIndex: 10 }, onclick: function() { Router.push('admin-outlet-create'); } }, '+')
    ]);
  }
};
