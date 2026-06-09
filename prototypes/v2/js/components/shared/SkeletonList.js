var SkeletonList = {
  view: function(vnode) {
    var count = vnode.attrs.count || 5;
    var rows = [];
    for (var i = 0; i < count; i++) {
      rows.push(m('.skeleton-row', { style: { animationDelay: (i * 0.1) + 's' } }));
    }
    return m('div', { style: { padding: '16px' } }, rows);
  }
};
