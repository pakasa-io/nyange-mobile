var MovementHistory = {
  oninit: function() {
    this.isLoading = true;
    this.movements = [];
    var self = this;
    setTimeout(function() {
      self.movements = MockData.MOVEMENTS.slice();
      self.isLoading = false;
      m.redraw();
    }, 400);
  },
  view: function() {
    var self = this;
    return m('.screen', [
      m(TopBar, { title: 'Movement History' }),
      m('.screen-body', [
        self.isLoading ? m(SkeletonList, { count: 4 })
        : self.movements.length === 0
          ? m(EmptyState, { title: 'No movements recorded.', icon: 'list' })
          : m('div', self.movements.map(function(mv) {
              var deltaStr = mv.quantity_delta > 0 ? '+' + mv.quantity_delta : String(mv.quantity_delta);
              var deltaColor = mv.quantity_delta > 0 ? '#059669' : '#dc2626';
              return m('.card-row', [
                m('.row-content', [
                  m('.row-title', mv.movement_type),
                  m('.row-subtitle', mv.vendor + ' · ' + mv.size + ' · ' + mv.condition)
                ]),
                m('.row-end', [
                  m('span', { style: { fontWeight: 600, color: deltaColor } }, deltaStr),
                  m('span', { style: { fontSize: '12px', color: '#999', marginLeft: '8px' } }, new Date(mv.created_at).toLocaleDateString())
                ])
              ]);
            }))
      ])
    ]);
  }
};
