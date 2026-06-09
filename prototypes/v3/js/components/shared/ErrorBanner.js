// js/components/shared/ErrorBanner.js — error message display

const ErrorBanner = {
  view(vnode) {
    const { message, onRetry } = vnode.attrs;
    if (!message) return null;
    return m('div.alert.alert-error', { style: { margin:'16px', borderRadius:'8px' } }, [
      m('span', message),
      onRetry ? m('button.btn.btn-sm.btn-ghost', { onclick: onRetry }, 'Retry') : null,
    ]);
  }
};

window.ErrorBanner = ErrorBanner;
