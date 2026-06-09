// js/components/shared/SkeletonList.js — loading placeholder

const SkeletonList = {
  view(vnode) {
    const count = vnode.attrs.count || 5;
    const items = [];
    for (let i = 0; i < count; i++) {
      items.push(
        m('div.skeleton', { style: { height:'48px', marginBottom:'8px', borderRadius:'8px' } })
      );
    }
    return m('div', { style: { padding:'16px' } }, items);
  }
};

window.SkeletonList = SkeletonList;
