// js/screens/cash/ReceiptsList.js — cash receipts list

const CashReceiptsList = {
  oninit(vnode) {
    this.isLoading = true
    this.receipts = []
    this.load()
  },

  load() {
    this.isLoading = true
    m.redraw()
    setTimeout(() => {
      this.receipts = [...CASH_RECEIPTS]
      this.isLoading = false
      m.redraw()
    }, 400)
  },

  view(vnode) {
    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%' } }, [
      m(TopBar, { title: 'Cash Receipts' }),

      m('div', { style: { flex:1, overflowY:'auto', padding:'16px' } }, [
        this.isLoading ? m(SkeletonList)
          : this.receipts.length === 0
            ? m(EmptyState, { icon: '\uD83D\uDCB5', title: 'No receipts' })
            : this.receipts.map(r =>
                m('div.card.bg-base-100.shadow-sm', {
                  style: { padding:'12px', marginBottom:'8px', cursor:'pointer' },
                  onclick: () => Router.push('cash-receipt-detail', { receiptId: r.id })
                }, [
                  m('div', { style: { display:'flex', justifyContent:'space-between' } }, [
                    m('div', [
                      m('div', { style: { fontWeight:'600' } }, '#' + r.id),
                      m('div', { style: { fontSize:'13px', color:'#666' } }, r.type.replace(/_/g, ' ')),
                    ]),
                    m('span', { style: { fontWeight:'700', color:'var(--color-primary, #6750A4)' } }, formatKES(r.amount_minor)),
                  ]),
                ])
              ),
      ]),
    ]);
  }
};

Router.registry['cash-receipts-list'] = CashReceiptsList;
window.CashReceiptsList = CashReceiptsList;
