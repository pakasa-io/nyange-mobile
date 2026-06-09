// js/screens/sales/WalkInHistory.js — walk-in sale history

const WalkInHistory = {
  oninit(vnode) {
    this.isLoading = true
    this.sales = []
    this.load()
  },

  load() {
    this.isLoading = true
    m.redraw()
    setTimeout(() => {
      this.sales = [
        { id:'WALK-0101', cash_received_minor:85000, items:[{name:'Total Energies 6KG', qty:1}], created_at:'2026-06-08T14:00:00Z' },
        { id:'WALK-0100', cash_received_minor:320000, items:[{name:'ProGas 20KG', qty:1}], created_at:'2026-06-07T11:00:00Z' },
      ]
      this.isLoading = false
      m.redraw()
    }, 400)
  },

  view(vnode) {
    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%' } }, [
      m(TopBar, { title: 'Walk-In History', onBack: () => Router.pop() }),

      m('div', { style: { flex:1, overflowY:'auto', padding:'16px' } }, [
        this.isLoading ? m(SkeletonList)
          : this.sales.length === 0
            ? m(EmptyState, { icon: '\uD83D\uDCB0', title: 'No walk-in sales yet' })
            : this.sales.map(sale =>
                m('div.card.bg-base-100.shadow-sm', { style: { padding:'12px', marginBottom:'8px' } }, [
                  m('div', { style: { display:'flex', justifyContent:'space-between' } }, [
                    m('div', [
                      m('div', { style: { fontWeight:'600' } }, '#' + sale.id),
                      m('div', { style: { fontSize:'13px', color:'#666' } }, sale.items.map(i => i.name).join(', ')),
                    ]),
                    m('span', { style: { fontWeight:'700', color:'var(--color-primary, #6750A4)' } }, formatKES(sale.cash_received_minor)),
                  ]),
                ])
              ),
      ]),
    ]);
  }
};

Router.registry['walk-in-history'] = WalkInHistory;
window.WalkInHistory = WalkInHistory;
