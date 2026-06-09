var StockLevels = {
  oninit: function() {
    this.isLoading = true;
    this.lots = [];
    var self = this;
    setTimeout(function() {
      self.lots = MockData.INVENTORY.slice();
      self.isLoading = false;
      m.redraw();
    }, 400);
  },
  view: function() {
    var self = this;
    return m('.screen', [
      m(TopBar, { title: 'Inventory', rightAction: { label: 'History', onclick: function() { Router.push('movement-history'); } } }),
      m('.screen-body', [
        self.isLoading ? m(SkeletonList, { count: 5 })
        : self.lots.length === 0
          ? m(EmptyState, { title: 'No inventory recorded.', icon: 'chart-bar', body: 'Create a stock adjustment to start.' })
          : m('div', self.lots.map(function(l) {
              return m('wa-card', { style: { marginBottom: '12px', padding: '12px' } }, [
                m('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' } }, [
                  m('div', [m('.row-title', l.vendor + ' · ' + l.size), m('span.status-badge.' + (l.condition === 'FULL' ? 'DELIVERED' : 'INACTIVE'), { style: { marginLeft: '8px' } }, l.condition)]),
                ]),
                m('div', { style: { display: 'flex', gap: '16px', marginBottom: '8px' } }, [
                  m('div', { style: { textAlign: 'center', flex: 1 } }, [m('div', { style: { fontSize: '11px', color: '#666' } }, 'On Hand'), m('div', { style: { fontSize: '18px', fontWeight: 700 } }, String(l.quantity_on_hand))]),
                  m('div', { style: { textAlign: 'center', flex: 1 } }, [m('div', { style: { fontSize: '11px', color: '#666' } }, 'Reserved'), m('div', { style: { fontSize: '18px', fontWeight: 700 } }, String(l.quantity_reserved))]),
                  m('div', { style: { textAlign: 'center', flex: 1 } }, [m('div', { style: { fontSize: '11px', color: '#666' } }, 'Available'), m('div', { style: { fontSize: '18px', fontWeight: 700, color: '#059669' } }, String(l.quantity_available))]),
                ]),
                m('wa-button', { appearance: 'outlined', size: 'small', style: { width: '100%' }, onclick: function() { Router.push('stock-adjustment', { lot: l }); } }, 'Adjust')
              ]);
            }))
      ])
    ]);
  }
};
