var ErrorBanner = {
  view: function(vnode) {
    if (!vnode.attrs.message) return null;
    return m('wa-alert', { variant: 'danger', style: { marginBottom: '8px' } },
      m('span', vnode.attrs.message)
    );
  }
};
