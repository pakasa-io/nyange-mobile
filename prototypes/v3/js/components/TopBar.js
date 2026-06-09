// js/components/TopBar.js — screen app bar with back button

const TopBar = {
  view(vnode) {
    const { title, onBack, rightAction } = vnode.attrs;
    const canBack = onBack && Router.canGoBack();

    return m('.top-bar', [
      canBack
        ? m('button.back-btn', { onclick: onBack }, '\u2190')
        : m('span', { style: { width:'36px' } }, ''),
      m('.title', title || ''),
      rightAction
        ? m('span', { style: { width:'36px', textAlign:'center' } }, rightAction)
        : m('span', { style: { width:'36px' } }, ''),
    ]);
  }
};

window.TopBar = TopBar;
