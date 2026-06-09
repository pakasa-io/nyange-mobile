// js/screens/cash/ReportNew.js — new cash report form

const CashReportNew = {
  oninit(vnode) {
    this.amount = ''
    this.notes = ''
    this.isSubmitting = false
  },

  get canSubmit() {
    return parseInt(this.amount) > 0;
  },

  view(vnode) {
    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%' } }, [
      m(TopBar, { title: 'New Cash Report', onBack: () => Router.pop() }),

      m('div', { style: { flex:1, overflowY:'auto', padding:'16px' } }, [
        m('div.card.bg-base-100.shadow-sm', { style: { padding:'16px', marginBottom:'16px' } }, [
          m('div', { style: { fontWeight:'600', marginBottom:'4px' } }, 'Agent'),
          m('div', Store.session.displayName),
          m('div', { style: { fontSize:'12px', color:'#666' } }, 'Outlet: ' + Store.session.outletId),
        ]),

        m('label.form-control', { style: { marginBottom:'12px' } }, [
          m('div.label', m('span.label-text', 'Cash Amount Collected')),
          m('input.input.input-bordered', {
            type: 'number',
            value: this.amount,
            placeholder: 'Total cash to report (KES minor units)',
            oninput: (e) => { this.amount = e.target.value; }
          }),
          this.amount ? m('div.label', m('span.label-text-alt', formatKES(parseInt(this.amount)))) : null,
        ]),

        m('label.form-control', [
          m('div.label', m('span.label-text', 'Notes (optional)')),
          m('textarea.textarea.textarea-bordered', {
            rows: 3,
            value: this.notes,
            placeholder: 'End of day report, etc.',
            oninput: (e) => { this.notes = e.target.value; }
          }),
        ]),
      ]),

      m('div', { style: { padding:'16px' } }, [
        m('button.btn.btn-primary.w-full', {
          disabled: !this.canSubmit || this.isSubmitting,
          onclick: () => {
            this.isSubmitting = true;
            setTimeout(() => {
              this.isSubmitting = false;
              Router.replace('cash-report-submitted', { amount: this.amount });
            }, 600);
          }
        }, this.isSubmitting ? 'Submitting…' : 'Submit Report'),
      ]),
    ]);
  }
};

Router.registry['cash-report-new'] = CashReportNew;
window.CashReportNew = CashReportNew;
