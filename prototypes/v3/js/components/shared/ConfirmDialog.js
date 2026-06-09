// js/components/shared/ConfirmDialog.js — modal confirmation dialog

const ConfirmDialog = {
  view(vnode) {
    const { open, title, body, confirmLabel, cancelLabel, onConfirm, onCancel, destructive } = vnode.attrs;
    if (!open) return null;

    return m('div', {
      style: {
        position:'fixed', inset:0, background:'rgba(0,0,0,.5)', zIndex:1000,
        display:'flex', alignItems:'flex-end', justifyContent:'center'
      },
      onclick: (e) => { if (e.target === e.currentTarget && onCancel) onCancel(); }
    }, m('div', {
      style: {
        background:'#fff', borderRadius:'16px 16px 0 0', width:'100%', maxWidth:'500px',
        padding:'24px', maxHeight:'60vh', overflowY:'auto'
      }
    }, [
      title ? m('div', { style: { fontSize:'18px', fontWeight:'600', marginBottom:'8px' } }, title) : null,
      body ? m('div', { style: { fontSize:'14px', color:'#666', marginBottom:'16px', whiteSpace:'pre-wrap' } }, body) : null,
      m('div', { style: { display:'flex', gap:'8px', justifyContent:'flex-end' } }, [
        cancelLabel ? m('button.btn.btn-ghost', { onclick: onCancel }, cancelLabel) : null,
        confirmLabel ? m('button.btn' + (destructive ? '.btn-error' : '.btn-primary'), { onclick: onConfirm }, confirmLabel) : null,
      ]),
    ]));
  }
};

window.ConfirmDialog = ConfirmDialog;
