// js/screens/inventory/MovementHistory.js — inventory movement log

const MovementHistory = {
  oninit(vnode) {
    this.isLoading = true
    this.movements = []
    this.load()
  },

  load() {
    this.isLoading = true
    m.redraw()
    setTimeout(() => {
      // Mock movements
      this.movements = [
        { id:'MOV-001', type:'RESTOCK', vendor:'Total Energies', size:'6KG', delta:5, reason:'Restock', created_at:'2026-06-08T10:00:00Z' },
        { id:'MOV-002', type:'ORDER_FULFILLMENT', vendor:'AfriGas', size:'12KG', delta:-3, reason:'ORD-1003', created_at:'2026-06-08T09:00:00Z' },
        { id:'MOV-003', type:'CORRECTION', vendor:'Kenol', size:'13KG', delta:2, reason:'Correction', created_at:'2026-06-07T15:00:00Z' },
        { id:'MOV-004', type:'DAMAGE_LOSS', vendor:'ProGas', size:'20KG', delta:-1, reason:'Damaged valve', created_at:'2026-06-07T11:00:00Z' },
      ]
      this.isLoading = false
      m.redraw()
    }, 400)
  },

  view(vnode) {
    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%' } }, [
      m(TopBar, { title: 'Movement History', onBack: () => Router.pop() }),

      m('div', { style: { flex:1, overflowY:'auto', padding:'16px' } }, [
        this.isLoading ? m(SkeletonList)
          : this.movements.length === 0
            ? m(EmptyState, { icon: '\uD83D\uDCCB', title: 'No movements recorded' })
            : this.movements.map(m =>
                m('div.card.bg-base-100.shadow-sm', { style: { padding:'12px', marginBottom:'8px' } }, [
                  m('div', { style: { display:'flex', justifyContent:'space-between' } }, [
                    m('div', [
                      m('div', { style: { fontWeight:'500' } }, m.vendor + ' \u00B7 ' + m.size),
                      m('div', { style: { fontSize:'12px', color:'#666' } }, m.type.replace(/_/g, ' ') + ' \u00B7 ' + m.reason),
                    ]),
                    m('span', {
                      style: { fontWeight:'700', fontSize:'16px', color: m.delta >= 0 ? '#1B5E20' : '#B3261E' }
                    }, (m.delta >= 0 ? '+' : '') + m.delta),
                  ]),
                ])
              ),
      ]),
    ]);
  }
};

Router.registry['inventory-movement-history'] = MovementHistory;
window.MovementHistory = MovementHistory;
