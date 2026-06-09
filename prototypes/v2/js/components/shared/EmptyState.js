var EmptyState = {
  view: function(vnode) {
    return m('.empty-state', [
      vnode.attrs.icon ? m('wa-icon', { name: vnode.attrs.icon, style: { fontSize: '48px', color: '#ccc' } }) : null,
      m('p', { style: { fontSize: '16px', color: '#666', margin: 0 } }, vnode.attrs.title || 'Nothing here yet.'),
      vnode.attrs.body ? m('p', { style: { fontSize: '14px', color: '#999', margin: 0 } }, vnode.attrs.body) : null,
      vnode.attrs.action ? m('wa-button', { appearance: 'outlined', size: 'small', onclick: vnode.attrs.action.onclick }, vnode.attrs.action.label) : null
    ]);
  }
};
