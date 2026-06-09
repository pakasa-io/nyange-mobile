// js/screens/inventory/StockLevels.js — inventory stock overview

const InventoryStockLevels = {
  oninit(vnode) {
    this.isLoading = true
    this.stock = []
    this.load()
  },

  load() {
    this.isLoading = true
    m.redraw()
    setTimeout(() => {
      this.stock = [...INVENTORY]
      this.isLoading = false
      m.redraw()
    }, 400)
  },

  view(vnode) {
    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%' } }, [
      m(TopBar, { title: 'Stock Levels' }),

      m('div', { style: { flex:1, overflowY:'auto', padding:'16px' } }, [
        this.isLoading ? m(SkeletonList)
          : this.stock.length === 0
            ? m(EmptyState, { icon: '\uD83D\uDCCA', title: 'No stock recorded', body: 'Create a stock adjustment to start' })
            : this.stock.map(item =>
                m('div.card.bg-base-100.shadow-sm', { style: { padding:'12px', marginBottom:'8px' } }, [
                  m('div', { style: { fontWeight:'600' } }, item.vendor + ' \u00B7 ' + item.size),
                  m('div', { style: { display:'flex', gap:'16px', marginTop:'4px', fontSize:'14px' } }, [
                    m('span', { style: { color:'#1B5E20' } }, '\uD83D\uDFE2 Full: ' + item.full),
                    m('span', { style: { color:'#E65100' } }, '\u26AA Empty: ' + item.empty),
                  ]),
                ])
              ),
      ]),
    ]);
  }
};

Router.registry['inventory-stock-levels'] = InventoryStockLevels;
window.InventoryStockLevels = InventoryStockLevels;
