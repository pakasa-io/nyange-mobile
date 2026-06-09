// js/screens/cash/ReportSubmitted.js — cash report submitted success

const CashReportSubmitted = {
  oninit(vnode) {
    this.reportId = 'RPT-' + Math.floor(100 + Math.random() * 900);
    this.amount = parseInt(vnode.attrs.amount) || 0;
  },

  view(vnode) {
    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%', background:'#fff' } }, [
      m('div', { style: { flex:1, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', padding:'32px', textAlign:'center' } }, [
        m('div', { style: { fontSize:'72px', marginBottom:'16px' } }, '\u2705'),
        m('h2', 'Report Submitted!'),
        m('div.card.bg-base-100.shadow-sm', { style: { padding:'16px', marginTop:'16px', width:'100%' } }, [
          m('div', { style: { fontSize:'12px', color:'#999' } }, 'Report #'),
          m('div', { style: { fontSize:'18px', fontWeight:'700' } }, this.reportId),
          m('div', { style: { marginTop:'8px', fontSize:'18px', fontWeight:'700', color:'var(--color-primary, #6750A4)' } }, formatKES(this.amount)),
        ]),
        m('p', { style: { color:'#666', marginTop:'16px' } }, 'Your report has been submitted for review.'),
      ]),

      m('div', { style: { padding:'16px' } }, [
        m('button.btn.btn-primary.w-full', { onclick: () => Router.setTab('cash') }, 'Back to Reports'),
      ]),
    ]);
  }
};

Router.registry['cash-report-submitted'] = CashReportSubmitted;
window.CashReportSubmitted = CashReportSubmitted;
