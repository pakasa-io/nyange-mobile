// js/components/shared/StatusBadge.js — color-coded status badge

const StatusBadge = {
  view(vnode) {
    const { status, label } = vnode.attrs;
    const cls = statusBadgeClass(status);
    const text = label || status.replace(/_/g, ' ');
    return m('span.badge.' + cls, { style: { textTransform:'capitalize' } }, text);
  }
};

window.StatusBadge = StatusBadge;
