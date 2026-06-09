var TopBar = {
  view: function(vnode) {
    var attrs = vnode.attrs;
    var canGoBack = Router.stack.length > 1 && !attrs.hideBack;
    return m('.top-bar', [
      canGoBack ? m('wa-button', { appearance: 'plain', size: 'small', onclick: function() {
        if (attrs.onBack) attrs.onBack();
        else Router.pop();
      } }, m('wa-icon', { name: 'chevron-left' })) : m('div', { style: { width: '32px' } }),
      m('.top-bar-title', attrs.title || ''),
      attrs.rightAction ? m('wa-button', { appearance: 'plain', size: 'small', onclick: attrs.rightAction.onclick }, attrs.rightAction.label) : m('div', { style: { width: '32px' } })
    ]);
  }
};
