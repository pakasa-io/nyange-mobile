// js/components/shared/EmptyState.js — empty list placeholder

const EmptyState = {
  view(vnode) {
    const { icon, title, body, actionLabel, onAction } = vnode.attrs;
    return m('div', { style: { display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', padding:'48px 24px', textAlign:'center' } }, [
      icon ? m('div', { style: { fontSize:'48px', marginBottom:'16px' } }, icon) : null,
      title ? m('div', { style: { fontSize:'16px', fontWeight:'600', marginBottom:'8px', color:'#555' } }, title) : null,
      body ? m('div', { style: { fontSize:'14px', color:'#999', marginBottom:'16px' } }, body) : null,
      actionLabel && onAction ? m('button.btn.btn-primary.btn-sm', { onclick: onAction }, actionLabel) : null,
    ]);
  }
};

window.EmptyState = EmptyState;
