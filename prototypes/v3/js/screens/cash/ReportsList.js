// js/screens/cash/ReportsList.js — cash reports list

const CashReportsList = {
  oninit(vnode) {
    this.isLoading = true
    this.reports = []
    this.load()
  },

  load() {
    this.isLoading = true
    m.redraw()
    setTimeout(() => {
      this.reports = [...CASH_REPORTS]
      this.isLoading = false
      m.redraw()
    }, 400)
  },

  view(vnode) {
    const isSupervisor = Store.has('cash.report.accept');
    const isAgent = Store.has('cash.report.submit');

    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%' } }, [
      m(TopBar, {
        title: 'Cash Reports',
        rightAction: isAgent ? m('button.btn.btn-primary.btn-xs', { onclick: () => Router.push('cash-report-new') }, '+ New') : null,
      }),

      m('div', { style: { flex:1, overflowY:'auto', padding:'16px' } }, [
        this.isLoading ? m(SkeletonList)
          : this.reports.length === 0
            ? m(EmptyState, { icon: '\uD83D\uDCC4', title: 'No reports yet' })
            : this.reports.map(r =>
                m('div.card.bg-base-100.shadow-sm', {
                  style: { padding:'12px', marginBottom:'8px', cursor:'pointer' },
                  onclick: () => {
                    if (isSupervisor && r.status === 'SUBMITTED') Router.push('cash-report-accept', { reportId: r.id });
                  }
                }, [
                  m('div', { style: { display:'flex', justifyContent:'space-between' } }, [
                    m('div', [
                      m('div', { style: { fontWeight:'600' } }, '#' + r.id + ' \u00B7 ' + r.agent_name),
                      m('div', { style: { fontSize:'13px', color:'#666' } }, new Date(r.submitted_at).toLocaleDateString()),
                    ]),
                    m('div', { style: { textAlign:'right' } }, [
                      m('div', { style: { fontWeight:'700', color:'var(--color-primary, #6750A4)' } }, formatKES(r.amount_minor)),
                      m(StatusBadge, { status: r.status }),
                    ]),
                  ]),
                ])
              ),
      ]),
    ]);
  }
};

Router.registry['cash-reports-list'] = CashReportsList;
window.CashReportsList = CashReportsList;
