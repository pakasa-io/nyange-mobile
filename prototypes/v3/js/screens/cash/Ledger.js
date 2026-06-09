// js/screens/cash/Ledger.js — cash ledger overview

const CashLedger = {
  oninit(vnode) {
    this.isLoading = true
    this.entries = []
    this.load()
  },

  load() {
    this.isLoading = true
    m.redraw()
    setTimeout(() => {
      this.entries = [
        { id:'ENT-001', type:'CREDIT', amount_minor:175000, source:'ORD-1004', description:'Order collection', created_at:'2026-06-07T14:30:00Z', balance_minor:175000 },
        { id:'ENT-002', type:'CREDIT', amount_minor:85000, source:'WALK-0101', description:'Walk-in sale', created_at:'2026-06-07T11:00:00Z', balance_minor:260000 },
        { id:'ENT-003', type:'DEBIT', amount_minor:935000, source:'RPT-001', description:'Cash report submitted', created_at:'2026-06-07T18:00:00Z', balance_minor:-675000 },
      ]
      this.isLoading = false
      m.redraw()
    }, 400)
  },

  view(vnode) {
    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%' } }, [
      m(TopBar, { title: 'Cash Ledger' }),

      m('div', { style: { flex:1, overflowY:'auto', padding:'16px' } }, [
        this.isLoading ? m(SkeletonList)
          : this.entries.length === 0
            ? m(EmptyState, { icon: '\uD83D\uDCD6', title: 'No ledger entries' })
            : this.entries.map(e =>
                m('div.card.bg-base-100.shadow-sm', { style: { padding:'12px', marginBottom:'8px' } }, [
                  m('div', { style: { display:'flex', justifyContent:'space-between' } }, [
                    m('div', [
                      m('div', { style: { fontWeight:'500' } }, e.description),
                      m('div', { style: { fontSize:'12px', color:'#666' } }, e.source + ' \u00B7 ' + e.type),
                    ]),
                    m('div', { style: { textAlign:'right' } }, [
                      m('div', { style: { fontWeight:'700', color: e.type === 'CREDIT' ? '#1B5E20' : '#B3261E' } },
                        (e.type === 'CREDIT' ? '+' : '-') + formatKES(e.amount_minor)),
                      m('div', { style: { fontSize:'11px', color:'#999' } }, 'Balance: ' + formatKES(e.balance_minor)),
                    ]),
                  ]),
                ])
              ),
      ]),
    ]);
  }
};

Router.registry['cash-ledger'] = CashLedger;
window.CashLedger = CashLedger;
