// js/screens/delivery/Failure.js — delivery agent: report delivery failure

const DeliveryFailure = {
  oninit(vnode) {
    this.taskId = vnode.attrs.taskId
    this.task = TASKS.find(t => t.id === this.taskId)
    this.reason = null
    this.note = ''
    this.isSubmitting = false
  },

  get canSubmit() {
    return this.reason && this.task;
  },

  view(vnode) {
    const t = this.task;
    if (!t) return m('.screen', m(ErrorBanner, { message: 'Task not found' }));

    const reasons = [
      { id:'customer_unavailable', label:'Customer unavailable' },
      { id:'customer_refused', label:'Customer refused delivery' },
      { id:'address_inaccessible', label:'Address inaccessible' },
      { id:'safety_risk', label:'Safety risk' },
      { id:'vehicle_issue', label:'Vehicle or agent issue' },
      { id:'other', label:'Other operational issue' },
    ];

    return m('.screen', { style: { display:'flex', flexDirection:'column', height:'100%' } }, [
      m(TopBar, { title: 'Report Failure', onBack: () => Router.pop() }),

      m('div', { style: { flex:1, overflowY:'auto', padding:'16px' } }, [
        m('div.card.bg-base-100.shadow-sm', { style: { padding:'16px', marginBottom:'16px' } }, [
          m('div', { style: { fontWeight:'600', marginBottom:'4px' } }, 'Task #' + t.id),
          m('div', { style: { fontSize:'14px', color:'#666' } }, t.customer_name + ' \u00B7 ' + t.address),
        ]),

        m('div', { style: { fontWeight:'600', marginBottom:'12px' } }, 'Failure Reason'),

        ...reasons.map(r =>
          m('label', { style: { display:'flex', alignItems:'center', gap:'8px', padding:'8px 0', cursor:'pointer' } }, [
            m('input.radio', {
              type: 'radio',
              name: 'failure_reason',
              checked: this.reason === r.id,
              onchange: () => { this.reason = r.id; }
            }),
            m('span', r.label),
          ])
        ),

        m('label.form-control', { style: { marginTop:'16px' } }, [
          m('div.label', m('span.label-text', 'Note (optional)')),
          m('textarea.textarea.textarea-bordered', {
            value: this.note,
            rows: 2,
            placeholder: 'Additional details...',
            oninput: (e) => { this.note = e.target.value; }
          }),
        ]),
      ]),

      m('div', { style: { padding:'16px' } }, [
        m('button.btn.btn-error.w-full', {
          disabled: !this.canSubmit || this.isSubmitting,
          onclick: () => {
            this.isSubmitting = true;
            setTimeout(() => {
              this.isSubmitting = false;
              t.status = 'FAILED';
              Router.replace('home', {});
            }, 600);
          }
        }, this.isSubmitting ? 'Submitting…' : 'Report Failure'),
      ]),
    ]);
  }
};

Router.registry['delivery-failure'] = DeliveryFailure;
window.DeliveryFailure = DeliveryFailure;
