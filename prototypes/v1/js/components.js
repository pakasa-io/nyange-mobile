window.App = window.App || {};

window.App.Components = (function() {
  var COPY = window.App.COPY;
  var Data = window.App.Data;

  function PrimaryBtn() {
    return { view: function(vnode) { var c = vnode.attrs; return m('div', { style: { width: '100%', margin: '8px 0' } },
      m('button', {
        disabled: !c.enabled || c.loading,
        onclick: function() { if (c.enabled && !c.loading && c.onclick) c.onclick(); },
        style: {
          width: '100%', padding: '14px 20px', borderRadius: '8px', border: 'none',
          fontSize: '15px', fontWeight: '600', cursor: (c.enabled && !c.loading) ? 'pointer' : 'default',
          background: (c.enabled && !c.loading) ? '#0052CC' : '#DFE1E6',
          color: (c.enabled && !c.loading) ? '#fff' : '#97A0AF',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
          transition: 'background 0.15s'
        }
      }, c.loading ? 'Loading...' : (c.icon ? c.icon + ' ' : '') + (c.label || ''))
    ); } };
  }

  function ErrorBanner() {
    return { view: function(vnode) { var c = vnode.attrs;
      if (!c.message) return m('div', { style: { display: 'none' } });
      return m('div', { class: 'error-banner' }, [
        m('span', { class: 'error-icon' }, '\u26A0'),
        m('span', { class: 'error-text' }, c.message),
        c.retryAction ? m('span', { class: 'error-retry', onclick: c.retryAction }, c.retryLabel || 'Retry') : null,
        c.dismissable !== false ? m('span', { style: { cursor: 'pointer', marginLeft: '8px', color: '#5E6C84' }, onclick: function() { if (c.ondismiss) c.ondismiss(); m.redraw(); } }, '\u2715') : null
      ]);
    } };
  }

  function EmptyState() {
    return { view: function(vnode) { var c = vnode.attrs;
      return m('div', { class: 'empty-state' }, [
        m('div', { class: 'empty-icon' }, c.icon || '\uD83D\uDCED'),
        m('div', { class: 'empty-title' }, c.title || ''),
        c.subtitle ? m('div', { class: 'empty-subtitle' }, c.subtitle) : null,
        c.actionLabel ? m('button', {
          onclick: c.actionFn,
          style: { padding: '10px 20px', borderRadius: '8px', border: '1px solid #0052CC', background: '#fff', color: '#0052CC', fontSize: '14px', fontWeight: '600', cursor: 'pointer' }
        }, c.actionLabel) : null
      ]);
    } };
  }

  function SkeletonLoader() {
    return { view: function(vnode) { var c = vnode.attrs;
      var visible = c.visible !== false;
      if (!visible) return m('div', { style: { display: 'none' } });
      var count = c.count || 5;
      var type = c.type || 'card';
      var items = [];
      for (var i = 0; i < count; i++) {
        items.push(m('div', { key: 'sk_' + i, class: type === 'card' ? 'skeleton-card' : 'skeleton-line', style: { width: type === 'line' ? (70 + Math.random() * 30) + '%' : '100%' } }));
      }
      return m('div', { class: 'vstack gap-sm' }, items);
    } };
  }

  function StatusBadge() {
    var colorMap = {
      'DELIVERED': 'green', 'ACTIVE': 'green', 'ACCEPTED': 'green', 'COMPLETED': 'green',
      'PENDING': 'amber', 'ASSIGNED': 'amber', 'SUBMITTED': 'amber',
      'CLAIMED': 'blue', 'RECORDED': 'blue',
      'READY_FOR_PICKUP': 'teal',
      'OUT_FOR_DELIVERY': 'purple', 'PICKED_UP': 'purple',
      'DELIVERY_FAILED': 'red', 'FAILED': 'red', 'SUSPENDED': 'red', 'REVOKED': 'red',
      'CUSTOMER_CANCELLED': 'gray', 'CANCELLED': 'gray', 'CLOSED': 'gray', 'INACTIVE': 'gray', 'DELETED': 'gray', 'DRAFT': 'gray'
    };
    return { view: function(vnode) { var c = vnode.attrs;
      var color = c.color || colorMap[c.status] || 'gray';
      return m('span', { class: 'status-badge ' + color }, c.label || c.status);
    } };
  }

  function ConfirmationDialog() {
    return { view: function(vnode) { var c = vnode.attrs;
      if (!c.open) return m('div', { style: { display: 'none' } });
      return m('div', { class: 'overlay', onclick: function(e) { if (e.target === e.currentTarget && c.onCancel) c.onCancel(); } }, [
        m('div', { class: 'modal', style: { maxWidth: '300px' } }, [
          m('div', { style: { fontSize: '17px', fontWeight: '600', marginBottom: '8px', textAlign: 'center' } }, c.title || 'Confirm'),
          m('div', { style: { fontSize: '14px', color: '#5E6C84', marginBottom: '16px', textAlign: 'center' } }, c.message || ''),
          m('div', { class: 'hstack', style: { gap: '12px', justifyContent: 'flex-end' } }, [
            m('button', { onclick: c.onCancel, style: { padding: '10px 16px', borderRadius: '6px', border: '1px solid #DFE1E6', background: '#fff', color: '#172B4D', fontSize: '14px', cursor: 'pointer' } }, c.cancelLabel || 'Cancel'),
            m('button', { onclick: c.onConfirm, style: { padding: '10px 16px', borderRadius: '6px', border: 'none', background: c.destructive ? '#DE350B' : '#0052CC', color: '#fff', fontSize: '14px', fontWeight: '600', cursor: 'pointer' } }, c.confirmLabel || 'Confirm')
          ])
        ])
      ]);
    } };
  }

  function mapStatusColor(status) {
    var m = { 'DELIVERED':'green','ACTIVE':'green','ACCEPTED':'green','COMPLETED':'green','PENDING':'amber','ASSIGNED':'amber','SUBMITTED':'amber','CLAIMED':'blue','RECORDED':'blue','READY_FOR_PICKUP':'teal','OUT_FOR_DELIVERY':'purple','PICKED_UP':'purple','DELIVERY_FAILED':'red','FAILED':'red','SUSPENDED':'red','REVOKED':'red','CUSTOMER_CANCELLED':'gray','CANCELLED':'gray','CLOSED':'gray','INACTIVE':'gray','DELETED':'gray','DRAFT':'gray' };
    return m[status] || 'gray';
  }

  function mapStatusLabel(status) {
    var m = { 'PENDING':'Pending','CLAIMED':'Claimed','READY_FOR_PICKUP':'Ready','OUT_FOR_DELIVERY':'Out','DELIVERED':'Delivered','CUSTOMER_CANCELLED':'Cancelled','DELIVERY_FAILED':'Failed','ASSIGNED':'Assigned','PICKED_UP':'Picked Up','FAILED':'Failed','CANCELLED':'Cancelled','RECORDED':'Recorded','REPORTED':'Reported','ACCEPTED':'Accepted','SUBMITTED':'Submitted','ACTIVE':'Active','SUSPENDED':'Suspended','CLOSED':'Closed','INACTIVE':'Inactive','DRAFT':'Draft','DELETED':'Deleted' };
    return m[status] || status;
  }

  return {
    PrimaryBtn: PrimaryBtn,
    ErrorBanner: ErrorBanner,
    EmptyState: EmptyState,
    SkeletonLoader: SkeletonLoader,
    StatusBadge: StatusBadge,
    ConfirmationDialog: ConfirmationDialog,
    mapStatusColor: mapStatusColor,
    mapStatusLabel: mapStatusLabel
  };
})();
