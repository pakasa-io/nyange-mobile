var StatusBadge = {
  view: function(vnode) {
    var status = vnode.attrs.status || '';
    var label = vnode.attrs.label || status.replace(/_/g, ' ');
    return m('span.status-badge.' + status, label);
  }
};
