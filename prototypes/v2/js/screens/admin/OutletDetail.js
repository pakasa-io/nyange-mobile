var AdminOutletDetail = {
  oninit: function(vnode) {
    this.outlet = vnode.attrs.outlet;
    this.confirmOpen = false;
    this.pendingAction = '';
    this.isLoading = false;
    this.error = null;
  },
  view: function(vnode) {
    var self = this;
    var o = self.outlet;
    if (!o) return m('.screen', [m(TopBar, { title: 'Outlet' }), m('.screen-body', [m('p', 'Not found.')])]);
    var canActivate = o.status === 'DRAFT' || o.status === 'SUSPENDED';
    var canSuspend = o.status === 'ACTIVE';
    var canClose = o.status !== 'CLOSED';
    var isClosed = o.status === 'CLOSED';

    return m('.screen', [
      m(TopBar, { title: 'Outlet' }),
      m('.screen-body', [
        m('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' } }, [
          m('h2', { style: { margin: 0 } }, o.name),
          m(StatusBadge, { status: o.status })
        ]),
        m('.detail-row', [m('.detail-label', 'Code'), m('.detail-value', o.code)]),
        o.phone ? m('.detail-row', [m('.detail-label', 'Phone'), m('.detail-value', o.phone)]) : null,
        o.address ? m('.detail-row', [m('.detail-label', 'Address'), m('.detail-value', o.address)]) : null,
        m('.detail-row', [m('.detail-label', 'Region'), m('.detail-value', o.region)]),
        m('.detail-row', [m('.detail-label', 'City'), m('.detail-value', o.city)]),
        self.error ? m('wa-alert', { variant: 'danger' }, self.error) : null,

        isClosed ? null : m('div', { style: { marginTop: '16px' } }, [
          m('wa-button', { appearance: 'outlined', style: { width: '100%', marginBottom: '8px' }, onclick: function() { Router.push('admin-outlet-edit', { outlet: o }); } }, 'Edit Outlet'),
          canActivate ? m('wa-button', { appearance: 'filled', style: { width: '100%', marginBottom: '8px', '--wa-color-primary-600': '#059669' }, onclick: function() { self.pendingAction = 'activate'; self.confirmOpen = true; } }, 'Activate') : null,
          canSuspend ? m('wa-button', { appearance: 'filled', style: { width: '100%', marginBottom: '8px', '--wa-color-primary-600': '#d97706' }, onclick: function() { self.pendingAction = 'suspend'; self.confirmOpen = true; } }, 'Suspend') : null,
          canClose ? m('wa-button', { appearance: 'outlined', style: { width: '100%', '--wa-color-primary-600': '#dc2626' }, onclick: function() { self.pendingAction = 'close'; self.confirmOpen = true; } }, 'Close Outlet') : null,
        ]),

        m(ConfirmDialog, {
          open: self.confirmOpen,
          title: self.pendingAction === 'close' ? 'Close this outlet permanently?' : 'Are you sure?',
          body: self.pendingAction === 'close' ? 'This cannot be undone.' : '',
          confirmLabel: self.pendingAction === 'close' ? 'Close' : 'Confirm',
          destructive: self.pendingAction === 'close',
          onCancel: function() { self.confirmOpen = false; },
          onConfirm: function() {
            self.confirmOpen = false;
            if (self.pendingAction === 'activate') o.status = 'ACTIVE';
            else if (self.pendingAction === 'suspend') o.status = 'SUSPENDED';
            else if (self.pendingAction === 'close') o.status = 'CLOSED';
          }
        })
      ])
    ]);
  }
};
