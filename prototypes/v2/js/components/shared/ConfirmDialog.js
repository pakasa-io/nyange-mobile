var ConfirmDialog = {
  view: function(vnode) {
    if (!vnode.attrs.open) return null;
    return m('wa-dialog', { open: true, label: vnode.attrs.title || 'Confirm' }, [
      m('div', { style: { padding: '16px' } }, [
        m('p', { style: { fontSize: '16px', fontWeight: 600, margin: '0 0 8px' } }, vnode.attrs.title || 'Are you sure?'),
        vnode.attrs.body ? m('p', { style: { fontSize: '14px', color: '#666', margin: '0 0 16px' } }, vnode.attrs.body) : null,
        vnode.attrs.noteInput ? m('input', {
          style: { width: '100%', padding: '8px', border: '1px solid #ddd', borderRadius: '6px', fontSize: '14px', boxSizing: 'border-box' },
          placeholder: vnode.attrs.notePlaceholder || '',
          oninput: function(e) { if (vnode.attrs.onNoteChange) vnode.attrs.onNoteChange(e.target.value); } }) : null,
        m('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '16px' } }, [
          m('wa-button', { appearance: 'outlined', size: 'small', onclick: vnode.attrs.onCancel }, 'Cancel'),
          m('wa-button', {
            appearance: 'filled', size: 'small',
            disabled: vnode.attrs.loading || false,
            onclick: vnode.attrs.onConfirm,
            style: vnode.attrs.destructive ? { '--wa-color-primary-600': '#dc2626' } : {}
          }, vnode.attrs.loading ? 'Please wait...' : (vnode.attrs.confirmLabel || 'Confirm'))
        ])
      ])
    ]);
  }
};
