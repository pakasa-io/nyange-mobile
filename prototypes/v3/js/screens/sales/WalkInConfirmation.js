// js/screens/sales/WalkInConfirmation.js — walk-in sale success

const WalkInConfirmation = {
  oninit(vnode) {
    this.saleId = 'WALK-' + Math.floor(1000 + Math.random() * 9000);
    this.total = vnode.attrs.total || 0;
  },

  view(vnode) {
    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%', background:'#fff' } }, [
      m('div', { style: { flex:1, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', padding:'32px', textAlign:'center' } }, [
        m('div', { style: { fontSize:'72px', marginBottom:'16px' } }, '\u2705'),
        m('h2', 'Sale Recorded!'),
        m('div.card.bg-base-100.shadow-sm', { style: { padding:'16px', marginTop:'16px', width:'100%' } }, [
          m('div', { style: { fontSize:'12px', color:'#999' } }, 'Sale #'),
          m('div', { style: { fontSize:'18px', fontWeight:'700' } }, this.saleId),
          m('div', { style: { marginTop:'8px', fontSize:'18px', fontWeight:'700', color:'var(--color-primary, #6750A4)' } }, formatKES(this.total)),
        ]),
      ]),

      m('div', { style: { padding:'16px' } }, [
        m('button.btn.btn-primary.w-full', { onclick: () => Router.setTab('inventory') }, 'Back to Inventory'),
        m('button.btn.btn-ghost.btn-sm.w-full', { style: { marginTop:'8px' }, onclick: () => Router.push('walk-in') }, 'New Sale'),
      ]),
    ]);
  }
};

Router.registry['walk-in-confirmation'] = WalkInConfirmation;
window.WalkInConfirmation = WalkInConfirmation;
