// js/screens/cash/ReportAccept.js — cash supervisor: accept report

const CashReportAccept = {
  oninit(vnode) {
    this.reportId = vnode.attrs.reportId
    this.report = CASH_REPORTS.find(r => r.id === this.reportId)
    this.variance = ''
    this.showAccept = false
  },

  view(vnode) {
    const r = this.report;
    if (!r) return m('.screen', m(ErrorBanner, { message: 'Report not found' }));

    const canAccept = r.status === 'SUBMITTED' && Store.has('cash.report.accept');

    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%' } }, [
      m(TopBar, { title: 'Report #' + r.id, onBack: () => Router.pop() }),

      m('div', { style: { flex:1, overflowY:'auto', padding:'16px' } }, [
        m(StatusBadge, { status: r.status }),

        m('div.card.bg-base-100.shadow-sm', { style: { padding:'16px', marginTop:'12px', marginBottom:'16px' } }, [
          m('div', { style: { fontSize:'12px', color:'#999' } }, 'Amount'),
          m('div', { style: { fontSize:'28px', fontWeight:'700', color:'var(--color-primary, #6750A4)' } }, formatKES(r.amount_minor)),
        ]),

        m('div.card.bg-base-100.shadow-sm', { style: { padding:'16px', marginBottom:'16px' } }, [
          m('div', { style: { fontWeight:'600', marginBottom:'8px' } }, 'Details'),
          m('div', { style: { fontSize:'14px', padding:'2px 0' } }, m('strong', 'Agent: '), r.agent_name),
          m('div', { style: { fontSize:'14px', padding:'2px 0' } }, m('strong', 'Outlet: '), r.outlet_id),
          m('div', { style: { fontSize:'14px', padding:'2px 0' } }, m('strong', 'Submitted: '), new Date(r.submitted_at).toLocaleString()),
          r.notes ? m('div', { style: { fontSize:'14px', padding:'2px 0', color:'#666' } }, 'Note: ' + r.notes) : null,
        ]),

        canAccept ? [
          m('label.form-control', { style: { marginBottom:'12px' } }, [
            m('div.label', m('span.label-text', 'Counted Cash (minor units)')),
            m('input.input.input-bordered', {
              type: 'number',
              value: this.variance,
              oninput: (e) => { this.variance = e.target.value; }
            }),
          ]),
          this.variance ? m('div', { style: { fontSize:'14px', padding:'4px 0' } },
            'Variance: ' + formatKES(parseInt(this.variance) - r.amount_minor)
          ) : null,
          m('button.btn.btn-primary.w-full', {
            onclick: () => { this.showAccept = true; }
          }, 'Accept Report'),
        ] : null,
      ]),

      this.showAccept ? m(ConfirmDialog, {
        open: true, title: 'Accept Report?',
        body: 'Accept report #' + r.id + ' for ' + formatKES(r.amount_minor) + '?',
        confirmLabel: 'Accept', cancelLabel: 'Cancel',
        onConfirm: () => {
          r.status = 'ACCEPTED';
          r.accepted_at = new Date().toISOString();
          this.showAccept = false;
          Router.pop();
        },
        onCancel: () => { this.showAccept = false; },
      }) : null,
    ]);
  }
};

Router.registry['cash-report-accept'] = CashReportAccept;
window.CashReportAccept = CashReportAccept;
