// js/screens/cash/ReceiptDetail.js — cash receipt detail

const CashReceiptDetail = {
  oninit(vnode) {
    this.receiptId = vnode.attrs.receiptId
    this.receipt = CASH_RECEIPTS.find(r => r.id === this.receiptId)
  },

  view(vnode) {
    const r = this.receipt;
    if (!r) return m('.screen', m(ErrorBanner, { message: 'Receipt not found' }));

    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%' } }, [
      m(TopBar, { title: 'Receipt #' + r.id, onBack: () => Router.pop() }),

      m('div', { style: { padding:'16px' } }, [
        m('div.card.bg-base-100.shadow-sm', { style: { padding:'16px', marginBottom:'16px' } }, [
          m('div', { style: { fontSize:'12px', color:'#999' } }, 'Amount'),
          m('div', { style: { fontSize:'28px', fontWeight:'700', color:'var(--color-primary, #6750A4)' } }, formatKES(r.amount_minor)),
        ]),

        m('div.card.bg-base-100.shadow-sm', { style: { padding:'16px', marginBottom:'16px' } }, [
          m('div', { style: { fontWeight:'600', marginBottom:'8px' } }, 'Details'),
          m('div', { style: { fontSize:'14px', padding:'2px 0' } }, m('strong', 'Type: '), r.type.replace(/_/g, ' ')),
          r.order_id ? m('div', { style: { fontSize:'14px', padding:'2px 0' } }, m('strong', 'Order: '), '#' + r.order_id) : null,
          m('div', { style: { fontSize:'14px', padding:'2px 0' } }, m('strong', 'Collected by: '), r.collected_by),
          m('div', { style: { fontSize:'14px', padding:'2px 0' } }, m('strong', 'Outlet: '), r.outlet_id),
          m('div', { style: { fontSize:'14px', padding:'2px 0', color:'#666' } }, new Date(r.created_at).toLocaleString()),
        ]),
      ]),
    ]);
  }
};

Router.registry['cash-receipt-detail'] = CashReceiptDetail;
window.CashReceiptDetail = CashReceiptDetail;
