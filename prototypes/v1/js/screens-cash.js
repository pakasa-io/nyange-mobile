window.App = window.App || {};

window.App.ScreensCash = (function() {
  var State = window.App.State;
  var Data = window.App.Data;
  var COPY = window.App.COPY;
  var Components = window.App.Components;
  var Layouts = window.App.Layouts;

  // ---- Toast ----
  var toastMsg = '';
  var toastTimer = null;
  function showToast(msg) {
    toastMsg = msg;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function() { toastMsg = ''; if (typeof m !== 'undefined') m.redraw(); }, 3000);
  }
  function getToast() { return toastMsg; }
  function clearToast() { toastMsg = ''; if (toastTimer) clearTimeout(toastTimer); }

  // ---- Helpers ----
  function formatTimestamp(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    var now = new Date();
    var diff = now - d;
    var mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return mins + 'm ago';
    var hrs = Math.floor(mins / 60);
    if (hrs < 24) return hrs + 'h ago';
    var days = Math.floor(hrs / 24);
    return days + 'd ago';
  }

  function formatCurrency(minor, currency) {
    return Data.formatMoney(minor, currency);
  }

  function getLabel(status, map, fallback) {
    return (map && map[status]) ? map[status] : (fallback || status);
  }

  var SOURCE_TYPE_LABELS = {
    'ONLINE_COD': 'Online COD',
    'WALKIN_SALE': 'Walk-In Sale',
    'MANUAL': 'Manual'
  };

  var ENTRY_TYPE_LABELS = {
    'WALKIN_CASH_IN': 'Walk-In Sale',
    'COD_CASH_IN': 'COD Collection',
    'CASH_REPORT_AGENT_DEBIT': 'Report Handover'
  };

  // Pull-to-refresh tracking
  function PullToRefresh(containerEl, threshold, onRefresh, isRefreshing) {
    var startY = 0;
    var dist = 0;
    var tracking = false;

    function onTouchStart(e) {
      if (containerEl.scrollTop > 0) return;
      tracking = true;
      startY = e.touches[0].clientY;
      dist = 0;
    }

    function onTouchMove(e) {
      if (!tracking) return;
      dist = Math.max(0, e.touches[0].clientY - startY);
      if (dist > 0) e.preventDefault();
    }

    function onTouchEnd() {
      if (!tracking) return;
      tracking = false;
      if (dist >= threshold && !isRefreshing) onRefresh();
      dist = 0;
    }

    containerEl.addEventListener('touchstart', onTouchStart, { passive: false });
    containerEl.addEventListener('touchmove', onTouchMove, { passive: false });
    containerEl.addEventListener('touchend', onTouchEnd);

    return {
      getDist: function() { return dist; },
      destroy: function() {
        containerEl.removeEventListener('touchstart', onTouchStart);
        containerEl.removeEventListener('touchmove', onTouchMove);
        containerEl.removeEventListener('touchend', onTouchEnd);
      }
    };
  }

  function Spinner(size) {
    size = size || 20;
    return m('span', {
      style: {
        display: 'inline-block', width: size + 'px', height: size + 'px',
        border: '2px solid #DFE1E6', borderTopColor: '#0052CC', borderRadius: '50%',
        animation: 'spin 0.6s linear infinite'
      }
    });
  }

  // ---- Toast Banner ----
  function ToastBanner() {
    return {
      view: function() {
        var msg = getToast();
        if (!msg) return m('div');
        return m('div', {
          style: {
            position: 'fixed', top: '12px', left: '50%', transform: 'translateX(-50%)',
            background: '#006644', color: '#fff', padding: '10px 20px', borderRadius: '8px',
            fontSize: '14px', fontWeight: '600', zIndex: 1000, boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
            maxWidth: '90%', textAlign: 'center'
          }
        }, msg);
      }
    };
  }

  function SubHeader(title, backRoute, rightLabel, rightRoute) {
    return {
      view: function() {
        return m('div', { class: 'sub-header', style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' } }, [
          m('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } }, [
            m('span', {
              style: { cursor: 'pointer', fontSize: '20px', color: '#0052CC', fontWeight: '600', lineHeight: '1' },
              onclick: function() { m.route.set(backRoute); }
            }, '\u2190'),
            m('span', { style: { fontSize: '18px', fontWeight: '700', color: '#172B4D' } }, title)
          ]),
          rightLabel ? m('button', {
            style: {
              padding: '6px 12px', borderRadius: '6px', border: '1px solid #0052CC',
              background: '#fff', color: '#0052CC', fontSize: '13px', fontWeight: '600', cursor: 'pointer'
            },
            onclick: function() { m.route.set(rightRoute); }
          }, rightLabel) : null
        ]);
      }
    };
  }

  // ========================================
  // CashReceiptList  (/cash/receipts)
  // ========================================
  function CashReceiptList() {
    var receipts = [];
    var is_loading = true;
    var is_refreshing = false;
    var has_error = false;
    var pullDist = 0;
    var ptr = null;

    function loadReceipts() {
      if (!receipts.length) is_loading = true;
      else is_refreshing = true;
      has_error = false;
      Data.apiStub('GET /cash/receipts').then(function(res) {
        if (res.status === 200) {
          receipts = res.data.receipts || [];
        } else {
          has_error = true;
        }
        is_loading = false;
        is_refreshing = false;
        pullDist = 0;
        if (typeof m !== 'undefined') m.redraw();
      }).catch(function() {
        has_error = true;
        is_loading = false;
        is_refreshing = false;
        pullDist = 0;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    function renderReceiptCard(receipt) {
      return m('div', {
        key: receipt.receipt_id,
        style: {
          background: '#fff', borderRadius: '10px', padding: '14px',
          boxShadow: '0 1px 3px rgba(0,0,0,0.08)', border: '1px solid #F4F5F7'
        }
      }, [
        m('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' } }, [
          m('span', { style: { fontSize: '15px', fontWeight: '700', color: '#172B4D' } }, receipt.receipt_no),
          m(Components.StatusBadge, { status: receipt.status, label: Components.mapStatusLabel(receipt.status) })
        ]),
        m('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '6px', fontSize: '12px', color: '#5E6C84' } }, [
          m('span', {
            style: {
              padding: '2px 8px', borderRadius: '4px', background: '#F4F5F7',
              fontSize: '11px', fontWeight: '600', color: '#5E6C84'
            }
          }, SOURCE_TYPE_LABELS[receipt.source_type] || receipt.source_type),
          receipt.order_no ? m('span', { style: { padding: '2px 8px', borderRadius: '4px', background: '#E3F2FD', fontSize: '11px', fontWeight: '600', color: '#0D47A1' } }, receipt.order_no) : null
        ]),
        m('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, [
          m('span', { style: { fontSize: '18px', fontWeight: '700', color: '#0052CC' } }, formatCurrency(receipt.amount_minor, receipt.currency)),
          m('span', { style: { fontSize: '12px', color: '#97A0AF' } }, formatTimestamp(receipt.created_at))
        ])
      ]);
    }

    return {
      oninit: function() { loadReceipts(); },
      oncreate: function(vnode) {
        var scrollEl = vnode.dom.querySelector('.scroll-view');
        if (scrollEl) {
          ptr = PullToRefresh(scrollEl, 60, function() { pullDist = 0; loadReceipts(); }, is_refreshing);
        }
      },
      onremove: function() { if (ptr) ptr.destroy(); },
      view: function() {
        var header = m(SubHeader(COPY.cash.receipts.title, '/', COPY.cash.ledger.title, '/cash/ledger'));
        var body = [];

        if (is_loading) {
          body.push(m(Components.SkeletonLoader, { count: 3, type: 'card', visible: true }));
        } else if (has_error) {
          body.push(m(Components.ErrorBanner, {
            message: COPY.common.error.server,
            retryAction: loadReceipts,
            retryLabel: COPY.common.retry,
            dismissable: false
          }));
        } else if (!receipts.length) {
          body.push(m(Components.EmptyState, {
            icon: '\uD83D\uDCB5',
            title: COPY.cash.receipts.empty,
            subtitle: ''
          }));
        } else {
          if (is_refreshing) {
            body.push(m('div', { style: { textAlign: 'center', padding: '8px', fontSize: '13px', color: '#5E6C84' } }, [Spinner(16), ' Refreshing...']));
          } else if (pullDist > 0) {
            body.push(m('div', {
              style: { textAlign: 'center', padding: '8px', fontSize: '13px', color: '#97A0AF', transform: 'translateY(' + Math.min(pullDist * 0.3, 20) + 'px)' }
            }, pullDist >= 60 ? '\u2B06 Release to refresh' : '\u2193 Pull to refresh'));
          }
          body.push(m('div', { class: 'vstack gap-md' },
            receipts.map(function(r) { return renderReceiptCard(r); })
          ));
        }

        return m(Layouts.DefaultMobileLayout, {
          header: [header],
          body: body,
          footer: m(Layouts.TabShell),
          overlay: m(ToastBanner)
        });
      }
    };
  }

  // ========================================
  // CashLedger  (/cash/ledger)
  // ========================================
  function CashLedger() {
    var entries = [];
    var is_loading = true;
    var is_refreshing = false;
    var has_error = false;
    var next_cursor = null;
    var has_next_page = false;
    var loading_more = false;
    var pullDist = 0;
    var ptr = null;

    function loadLedger(isLoadMore) {
      if (isLoadMore) {
        loading_more = true;
      } else if (!entries.length) {
        is_loading = true;
      } else {
        is_refreshing = true;
      }
      has_error = false;
      var params = {};
      if (isLoadMore && next_cursor) params.cursor = next_cursor;

      Data.apiStub('GET /cash/ledger', params).then(function(res) {
        if (res.status === 200) {
          if (isLoadMore) {
            entries = entries.concat(res.data.entries || []);
          } else {
            entries = res.data.entries || [];
          }
          next_cursor = res.data.next_cursor;
          has_next_page = res.data.has_next_page;
        } else {
          if (!isLoadMore) has_error = true;
        }
        is_loading = false;
        is_refreshing = false;
        loading_more = false;
        pullDist = 0;
        if (typeof m !== 'undefined') m.redraw();
      }).catch(function() {
        if (!isLoadMore) has_error = true;
        is_loading = false;
        is_refreshing = false;
        loading_more = false;
        pullDist = 0;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    function renderLedgerCard(entry) {
      var isCredit = entry.amount_minor >= 0;
      var amountColor = isCredit ? '#006644' : '#DE350B';
      var amountPrefix = isCredit ? '+' : '';
      var entryLabel = ENTRY_TYPE_LABELS[entry.entry_type] || entry.entry_type;

      return m('div', {
        key: entry.entry_id,
        style: {
          background: '#fff', borderRadius: '10px', padding: '14px',
          boxShadow: '0 1px 3px rgba(0,0,0,0.08)', border: '1px solid #F4F5F7'
        }
      }, [
        m('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '6px' } }, [
          m('span', {
            style: {
              padding: '2px 8px', borderRadius: '4px', background: '#F4F5F7',
              fontSize: '12px', fontWeight: '600', color: '#5E6C84'
            }
          }, entryLabel),
          m('span', { style: { fontSize: '17px', fontWeight: '700', color: amountColor } }, amountPrefix + formatCurrency(Math.abs(entry.amount_minor), 'KES'))
        ]),
        m('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, [
          m('span', { style: { fontSize: '13px', color: '#5E6C84' } }, entry.source_ref || '\u2014'),
          m('span', { style: { fontSize: '12px', color: '#97A0AF' } }, formatTimestamp(entry.created_at))
        ])
      ]);
    }

    function handleScroll(vnode) {
      var scrollEl = vnode.dom.querySelector('.scroll-view');
      if (!scrollEl) return;
      scrollEl.addEventListener('scroll', function() {
        if (loading_more || !has_next_page) return;
        var bottom = scrollEl.scrollHeight - scrollEl.scrollTop - scrollEl.clientHeight;
        if (bottom < 200) {
          loadLedger(true);
        }
      });
    }

    return {
      oninit: function() { loadLedger(false); },
      oncreate: function(vnode) {
        var scrollEl = vnode.dom.querySelector('.scroll-view');
        if (scrollEl) {
          ptr = PullToRefresh(scrollEl, 60, function() { pullDist = 0; loadLedger(false); }, is_refreshing);
          handleScroll(vnode);
        }
      },
      onremove: function() { if (ptr) ptr.destroy(); },
      view: function() {
        var header = m(SubHeader(COPY.cash.ledger.title, '/cash/receipts', COPY.cash.receipts.title, '/cash/receipts'));
        var body = [];

        if (is_loading) {
          body.push(m(Components.SkeletonLoader, { count: 4, type: 'card', visible: true }));
        } else if (has_error) {
          body.push(m(Components.ErrorBanner, {
            message: COPY.common.error.server,
            retryAction: function() { loadLedger(false); },
            retryLabel: COPY.common.retry,
            dismissable: false
          }));
        } else if (!entries.length) {
          body.push(m(Components.EmptyState, {
            icon: '\uD83D\uDCCA',
            title: COPY.cash.ledger.empty,
            subtitle: ''
          }));
        } else {
          if (is_refreshing) {
            body.push(m('div', { style: { textAlign: 'center', padding: '8px', fontSize: '13px', color: '#5E6C84' } }, [Spinner(16), ' Refreshing...']));
          } else if (pullDist > 0) {
            body.push(m('div', {
              style: { textAlign: 'center', padding: '8px', fontSize: '13px', color: '#97A0AF', transform: 'translateY(' + Math.min(pullDist * 0.3, 20) + 'px)' }
            }, pullDist >= 60 ? '\u2B06 Release to refresh' : '\u2193 Pull to refresh'));
          }
          body.push(m('div', { class: 'vstack gap-md' },
            entries.map(function(e) { return renderLedgerCard(e); })
          ));
          if (loading_more) {
            body.push(m('div', { style: { textAlign: 'center', padding: '12px' } }, [Spinner(16), ' Loading more...']));
          }
        }

        return m(Layouts.DefaultMobileLayout, {
          header: [header],
          body: body,
          footer: m(Layouts.TabShell),
          overlay: m(ToastBanner)
        });
      }
    };
  }

  // ========================================
  // CashReportsList  (/cash/reports)
  // ========================================
  function CashReportsList() {
    var reports = [];
    var is_loading = true;
    var is_refreshing = false;
    var has_error = false;
    var pullDist = 0;
    var ptr = null;

    function loadReports() {
      if (!reports.length) is_loading = true;
      else is_refreshing = true;
      has_error = false;
      Data.apiStub('GET /delivery/cash-reports').then(function(res) {
        if (res.status === 200) {
          reports = res.data.reports || [];
        } else {
          has_error = true;
        }
        is_loading = false;
        is_refreshing = false;
        pullDist = 0;
        if (typeof m !== 'undefined') m.redraw();
      }).catch(function() {
        has_error = true;
        is_loading = false;
        is_refreshing = false;
        pullDist = 0;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    function isCurrentUserAgent(report) {
      return report.agent_name === 'You';
    }

    function renderReportCard(report) {
      return m('div', {
        key: report.report_id,
        style: {
          background: '#fff', borderRadius: '10px', padding: '14px',
          boxShadow: '0 1px 3px rgba(0,0,0,0.08)', border: '1px solid #F4F5F7',
          cursor: 'pointer'
        },
        onclick: function() { m.route.set('/cash/reports/' + report.report_id); }
      }, [
        m('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' } }, [
          m('span', { style: { fontSize: '15px', fontWeight: '700', color: '#172B4D' } }, report.report_no),
          m(Components.StatusBadge, { status: report.status, label: Components.mapStatusLabel(report.status) })
        ]),
        m('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, [
          m('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, [
            isCurrentUserAgent(report) ? null : m('span', { style: { fontSize: '13px', color: '#5E6C84' } }, report.agent_name),
            m('span', { style: { fontSize: '18px', fontWeight: '700', color: '#0052CC' } }, formatCurrency(report.reported_total_minor, report.currency))
          ]),
          m('span', { style: { fontSize: '12px', color: '#97A0AF' } }, formatTimestamp(report.created_at))
        ])
      ]);
    }

    return {
      oninit: function() { loadReports(); },
      oncreate: function(vnode) {
        var scrollEl = vnode.dom.querySelector('.scroll-view');
        if (scrollEl) {
          ptr = PullToRefresh(scrollEl, 60, function() { pullDist = 0; loadReports(); }, is_refreshing);
        }
      },
      onremove: function() { if (ptr) ptr.destroy(); },
      view: function() {
        var header = m(SubHeader(COPY.cash.report.list.title, '/', COPY.cash.report.new.title, '/cash/reports/new'));
        var body = [];

        if (is_loading) {
          body.push(m(Components.SkeletonLoader, { count: 3, type: 'card', visible: true }));
        } else if (has_error) {
          body.push(m(Components.ErrorBanner, {
            message: COPY.common.error.server,
            retryAction: loadReports,
            retryLabel: COPY.common.retry,
            dismissable: false
          }));
        } else if (!reports.length) {
          body.push(m(Components.EmptyState, {
            icon: '\uD83D\uDCCA',
            title: COPY.cash.report.list.empty,
            subtitle: '',
            actionLabel: 'New Report',
            actionFn: function() { m.route.set('/cash/reports/new'); }
          }));
        } else {
          if (is_refreshing) {
            body.push(m('div', { style: { textAlign: 'center', padding: '8px', fontSize: '13px', color: '#5E6C84' } }, [Spinner(16), ' Refreshing...']));
          } else if (pullDist > 0) {
            body.push(m('div', {
              style: { textAlign: 'center', padding: '8px', fontSize: '13px', color: '#97A0AF', transform: 'translateY(' + Math.min(pullDist * 0.3, 20) + 'px)' }
            }, pullDist >= 60 ? '\u2B06 Release to refresh' : '\u2193 Pull to refresh'));
          }
          body.push(m('div', { class: 'vstack gap-md' },
            reports.map(function(r) { return renderReportCard(r); })
          ));
        }

        return m(Layouts.DefaultMobileLayout, {
          header: [header],
          body: body,
          footer: m(Layouts.TabShell),
          overlay: m(ToastBanner)
        });
      }
    };
  }

  // ========================================
  // CashReportNew  (/cash/reports/new)
  // ========================================
  function CashReportNew() {
    var receipts = [];
    var is_loading = true;
    var has_error = false;
    var selected_ids = {};
    var is_submitting = false;
    var error = '';

    function loadReceipts() {
      is_loading = true;
      has_error = false;
      error = '';
      selection = {};
      Data.apiStub('GET /cash/receipts').then(function(res) {
        if (res.status === 200) {
          receipts = (res.data.receipts || []).filter(function(r) { return r.status === 'RECORDED'; });
        } else {
          has_error = true;
        }
        is_loading = false;
        if (typeof m !== 'undefined') m.redraw();
      }).catch(function() {
        has_error = true;
        is_loading = false;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    function toggleReceipt(receiptId) {
      if (selected_ids[receiptId]) {
        delete selected_ids[receiptId];
      } else {
        selected_ids[receiptId] = true;
      }
    }

    function getSelectedIds() {
      return Object.keys(selected_ids);
    }

    function getSelectedTotal() {
      var total = 0;
      receipts.forEach(function(r) {
        if (selected_ids[r.receipt_id]) total += r.amount_minor;
      });
      return total;
    }

    function getSelectedCount() {
      return getSelectedIds().length;
    }

    function doSubmit() {
      var selCount = getSelectedCount();
      if (selCount === 0) return;
      is_submitting = true;
      error = '';
      Data.apiStub('POST /delivery/cash-reports', {
        receipt_ids: getSelectedIds()
      }).then(function(res) {
        is_submitting = false;
        if (res.status === 201) {
          showToast(COPY.cash.report.submitted.message.replace('{report_no}', res.data.report_no));
          m.route.set('/cash/reports/' + res.data.report_id + '?from=new');
        } else {
          error = COPY.common.error.server;
        }
        if (typeof m !== 'undefined') m.redraw();
      }).catch(function() {
        is_submitting = false;
        error = COPY.common.error.network;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    function renderReceiptRow(receipt) {
      var isSelected = !!selected_ids[receipt.receipt_id];
      return m('div', {
        key: receipt.receipt_id,
        style: {
          display: 'flex', alignItems: 'center', gap: '10px',
          padding: '12px 14px', borderRadius: '8px',
          background: isSelected ? '#F4F5F7' : '#fff',
          border: '1px solid ' + (isSelected ? '#0052CC' : '#F4F5F7'),
          cursor: 'pointer'
        },
        onclick: function() { toggleReceipt(receipt.receipt_id); }
      }, [
        m('div', {
          style: {
            width: '20px', height: '20px', borderRadius: '4px',
            border: '2px solid ' + (isSelected ? '#0052CC' : '#DFE1E6'),
            background: isSelected ? '#0052CC' : '#fff',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0, fontSize: '12px', color: '#fff', fontWeight: '700'
          }
        }, isSelected ? '\u2713' : null),
        m('div', { style: { flex: 1 } }, [
          m('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, [
            m('span', { style: { fontSize: '14px', fontWeight: '600', color: '#172B4D' } }, receipt.receipt_no),
            m('span', { style: { fontSize: '16px', fontWeight: '700', color: '#0052CC' } }, formatCurrency(receipt.amount_minor, receipt.currency))
          ]),
          m('div', { style: { display: 'flex', gap: '6px', marginTop: '4px' } }, [
            m('span', {
              style: { padding: '1px 6px', borderRadius: '3px', background: '#F4F5F7', fontSize: '11px', fontWeight: '600', color: '#5E6C84' }
            }, SOURCE_TYPE_LABELS[receipt.source_type] || receipt.source_type),
            receipt.order_no ? m('span', { style: { fontSize: '12px', color: '#97A0AF' } }, receipt.order_no) : null
          ])
        ])
      ]);
    }

    return {
      oninit: loadReceipts,
      view: function() {
        var header = m(SubHeader(COPY.cash.report.new.title, '/cash/reports'));
        var body = [];
        var selCount = getSelectedCount();
        var selTotal = getSelectedTotal();

        if (is_loading) {
          return m(Layouts.DefaultMobileLayout, {
            header: [header],
            body: [m(Components.SkeletonLoader, { count: 4, type: 'card', visible: true })],
            footer: m(Layouts.TabShell),
            overlay: m(ToastBanner)
          });
        }

        if (has_error) {
          return m(Layouts.DefaultMobileLayout, {
            header: [header],
            body: [m(Components.ErrorBanner, {
              message: COPY.common.error.server,
              retryAction: loadReceipts,
              retryLabel: COPY.common.retry,
              dismissable: false
            })],
            footer: m(Layouts.TabShell),
            overlay: m(ToastBanner)
          });
        }

        if (!receipts.length) {
          body.push(m(Components.EmptyState, {
            icon: '\uD83D\uDCB5',
            title: COPY.cash.report.new.empty,
            subtitle: ''
          }));
        } else {
          body.push(m('div', { style: { fontSize: '13px', color: '#5E6C84', marginBottom: '4px' } }, COPY.cash.report.new.select));
          body.push(m('div', { class: 'vstack gap-sm' },
            receipts.map(function(r) { return renderReceiptRow(r); })
          ));
        }

        // Error
        if (error) {
          body.push(m(Components.ErrorBanner, { message: error, dismissable: true, ondismiss: function() { error = ''; } }));
        }

        // Footer with selection summary and submit button
        var footer = null;
        if (receipts.length > 0) {
          footer = m('div', { class: 'sticky-footer', style: { background: '#fff', padding: '0 16px 16px' } }, [
            selCount > 0 ? m('div', {
              style: {
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                padding: '10px 0', marginBottom: '8px',
                borderTop: '1px solid #F4F5F7'
              }
            }, [
              m('span', { style: { fontSize: '13px', color: '#5E6C84' } }, COPY.cash.report.new.selected_count.replace('{count}', selCount)),
              m('span', { style: { fontSize: '18px', fontWeight: '700', color: '#172B4D' } }, formatCurrency(selTotal, 'KES'))
            ]) : null,
            m('button', {
              disabled: selCount === 0 || is_submitting,
              style: {
                width: '100%', padding: '14px 0', borderRadius: '8px', border: 'none',
                background: (selCount > 0 && !is_submitting) ? '#0052CC' : '#DFE1E6',
                color: (selCount > 0 && !is_submitting) ? '#fff' : '#97A0AF',
                fontSize: '15px', fontWeight: '600',
                cursor: (selCount > 0 && !is_submitting) ? 'pointer' : 'default',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px'
              },
              onclick: doSubmit
            }, is_submitting ? [Spinner(14), ' Submitting...'] : COPY.cash.report.new.submit)
          ]);
        }

        return m(Layouts.DefaultMobileLayout, {
          header: [header],
          body: body,
          footer: footer,
          overlay: m(ToastBanner)
        });
      }
    };
  }

  // ========================================
  // CashReportSubmitted  (/cash/reports/:report_id  or  /cash/reports/:report_id/submitted)
  // ========================================
  function CashReportSubmitted() {
    var report = null;
    var is_loading = true;
    var error = '';
    var from_new = false;

    function loadReport() {
      var reportId = m.route.param('report_id');
      from_new = m.route.param('from') === 'new';
      is_loading = true;
      error = '';
      Data.apiStub('GET /delivery/cash-reports/:id', { id: reportId }).then(function(res) {
        if (res.status === 200) {
          report = res.data;
        } else {
          error = COPY.common.error.generic;
        }
        is_loading = false;
        if (typeof m !== 'undefined') m.redraw();
      }).catch(function() {
        error = COPY.common.error.network;
        is_loading = false;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    function isSupervisor() {
      return State.getRoles().isCashSupervisor;
    }

    function renderReceiptRow(item, idx) {
      return m('div', {
        key: idx,
        style: {
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          padding: '8px 0', borderBottom: '1px solid #F4F5F7',
          fontSize: '14px', color: '#172B4D'
        }
      }, [
        m('div', {}, [
          m('span', { style: { fontWeight: '600' } }, item.receipt_no),
          item.order_no ? m('span', { style: { color: '#97A0AF', marginLeft: '8px', fontSize: '12px' } }, item.order_no) : null
        ]),
        m('span', { style: { fontWeight: '600', color: '#0052CC' } }, formatCurrency(item.amount, 'KES'))
      ]);
    }

    return {
      oninit: loadReport,
      view: function() {
        var reportId = m.route.param('report_id');
        var header = m(SubHeader(COPY.cash.report.submitted.title, '/cash/reports'));

        if (is_loading) {
          return m(Layouts.DefaultMobileLayout, {
            header: [header],
            body: [m(Components.SkeletonLoader, { count: 5, type: 'line', visible: true })],
            overlay: m(ToastBanner)
          });
        }

        if (error) {
          return m(Layouts.DefaultMobileLayout, {
            header: [header],
            body: [m(Components.ErrorBanner, {
              message: error,
              retryAction: loadReport,
              retryLabel: COPY.common.retry,
              dismissable: false
            })],
            overlay: m(ToastBanner)
          });
        }

        if (!report) {
          return m(Layouts.DefaultMobileLayout, {
            header: [header],
            body: [m(Components.EmptyState, {
              icon: '\u2753',
              title: 'Report not found',
              subtitle: ''
            })],
            overlay: m(ToastBanner)
          });
        }

        var body = [];

        // Confirmation banner for new reports
        if (from_new) {
          body.push(m('div', {
            style: {
              background: '#E3FCEF', borderRadius: '10px', padding: '14px',
              border: '1px solid #ABF5D1', display: 'flex', alignItems: 'center', gap: '10px'
            }
          }, [
            m('span', { style: { fontSize: '20px' } }, '\u2705'),
            m('div', {}, [
              m('div', { style: { fontSize: '15px', fontWeight: '700', color: '#006644' } }, COPY.cash.report.submitted.title),
              m('div', { style: { fontSize: '13px', color: '#006644' } }, COPY.cash.report.submitted.message.replace('{report_no}', report.report_no))
            ])
          ]));
        }

        // Summary card
        body.push(m('div', {
          style: {
            background: '#fff', borderRadius: '10px', padding: '14px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.08)', border: '1px solid #F4F5F7'
          }
        }, [
          m('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' } }, [
            m('span', { style: { fontSize: '17px', fontWeight: '700', color: '#172B4D' } }, report.report_no),
            m(Components.StatusBadge, { status: report.status, label: Components.mapStatusLabel(report.status) })
          ]),
          m('div', { style: { fontSize: '13px', color: '#5E6C84', marginBottom: '4px' } }, [
            m('span', {}, 'Agent: ' + (report.agent_name || '\u2014'))
          ]),
          m('div', { style: { fontSize: '12px', color: '#97A0AF' } }, formatTimestamp(report.created_at))
        ]));

        // Receipt list
        var items = report.report_receipts || [];
        if (items.length > 0) {
          body.push(m('div', {
            style: {
              background: '#fff', borderRadius: '10px', padding: '14px',
              boxShadow: '0 1px 3px rgba(0,0,0,0.08)', border: '1px solid #F4F5F7'
            }
          }, [
            m('div', { style: { fontSize: '13px', fontWeight: '600', color: '#5E6C84', marginBottom: '8px' } }, 'Receipts'),
            m('div', { class: 'vstack gap-xs' },
              items.map(function(item, idx) { return renderReceiptRow(item, idx); })
            ),
            m('div', {
              style: {
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                padding: '10px 0 0', borderTop: '1px solid #DFE1E6', marginTop: '4px',
                fontSize: '16px', fontWeight: '700', color: '#172B4D'
              }
            }, [
              m('span', {}, 'Total'),
              m('span', { style: { color: '#0052CC' } }, formatCurrency(report.reported_total_minor, report.currency))
            ])
          ]));
        }

        // Accept button for supervisors
        var footer = null;
        if (isSupervisor() && report.status === 'SUBMITTED') {
          footer = m('div', { class: 'sticky-footer', style: { background: '#fff', padding: '0 16px 16px' } }, [
            m('button', {
              style: {
                width: '100%', padding: '14px 0', borderRadius: '8px', border: 'none',
                background: '#0052CC', color: '#fff', fontSize: '15px', fontWeight: '600', cursor: 'pointer'
              },
              onclick: function() { m.route.set('/cash/reports/' + reportId + '/accept'); }
            }, 'Accept Report')
          ]);
        }

        return m(Layouts.DefaultMobileLayout, {
          header: [header],
          body: body,
          footer: footer,
          overlay: m(ToastBanner)
        });
      }
    };
  }

  // ========================================
  // CashReportAccept  (/cash/reports/:report_id/accept)
  // ========================================
  function CashReportAccept() {
    var report = null;
    var is_loading = true;
    var is_submitting = false;
    var error = '';
    var counted_amount_str = '';
    var acceptance_result = null;

    function loadReport() {
      var reportId = m.route.param('report_id');
      is_loading = true;
      error = '';
      acceptance_result = null;
      counted_amount_str = '';
      Data.apiStub('GET /delivery/cash-reports/:id', { id: reportId }).then(function(res) {
        if (res.status === 200) {
          report = res.data;
          counted_amount_str = String(report.reported_total_minor / 100);
        } else {
          error = COPY.common.error.generic;
        }
        is_loading = false;
        if (typeof m !== 'undefined') m.redraw();
      }).catch(function() {
        error = COPY.common.error.network;
        is_loading = false;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    function getCountedAmountMinor() {
      var val = parseFloat(counted_amount_str);
      if (isNaN(val) || val < 0) return 0;
      return Math.round(val * 100);
    }

    function getVarianceMinor() {
      if (!report) return 0;
      return getCountedAmountMinor() - report.reported_total_minor;
    }

    function doAccept() {
      var reportId = m.route.param('report_id');
      is_submitting = true;
      error = '';
      Data.apiStub('POST /delivery/cash-reports/:id/accept', {
        id: reportId,
        counted_amount_minor: getCountedAmountMinor()
      }).then(function(res) {
        is_submitting = false;
        if (res.status === 200) {
          acceptance_result = {
            variance_minor: res.data.variance_minor || getVarianceMinor(),
            has_variance: res.data.has_variance || (getVarianceMinor() !== 0)
          };
          showToast('Report Accepted');
        } else {
          error = COPY.common.error.server;
        }
        if (typeof m !== 'undefined') m.redraw();
      }).catch(function() {
        is_submitting = false;
        error = COPY.common.error.network;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    function renderReceiptRow(item, idx) {
      return m('div', {
        key: idx,
        style: {
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          padding: '6px 0', borderBottom: '1px solid #F4F5F7',
          fontSize: '13px', color: '#172B4D'
        }
      }, [
        m('span', {}, item.receipt_no),
        m('span', { style: { fontWeight: '600' } }, formatCurrency(item.amount, 'KES'))
      ]);
    }

    return {
      oninit: loadReport,
      view: function() {
        var reportId = m.route.param('report_id');
        var header = m(SubHeader(COPY.cash.report.accept.title, '/cash/reports/' + reportId));

        if (is_loading) {
          return m(Layouts.DefaultMobileLayout, {
            header: [header],
            body: [m(Components.SkeletonLoader, { count: 4, type: 'line', visible: true })],
            overlay: m(ToastBanner)
          });
        }

        if (error) {
          return m(Layouts.DefaultMobileLayout, {
            header: [header],
            body: [m(Components.ErrorBanner, { message: error, retryAction: loadReport, retryLabel: COPY.common.retry, dismissable: false })],
            overlay: m(ToastBanner)
          });
        }

        if (!report) return m('div');

        var body = [];

        // Report summary
        body.push(m('div', {
          style: {
            background: '#fff', borderRadius: '10px', padding: '14px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.08)', border: '1px solid #F4F5F7'
          }
        }, [
          m('div', { style: { fontSize: '17px', fontWeight: '700', color: '#172B4D', marginBottom: '8px' } }, report.report_no),
          m('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' } }, [
            m('span', { style: { fontSize: '13px', color: '#5E6C84' } }, 'Agent'),
            m('span', { style: { fontSize: '14px', fontWeight: '600', color: '#172B4D' } }, report.agent_name || '\u2014')
          ]),
          m('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' } }, [
            m('span', { style: { fontSize: '13px', color: '#5E6C84' } }, 'Reported Total'),
            m('span', { style: { fontSize: '18px', fontWeight: '700', color: '#0052CC' } }, formatCurrency(report.reported_total_minor, report.currency))
          ]),
          m('div', { style: { fontSize: '12px', color: '#97A0AF' } }, formatTimestamp(report.created_at))
        ]));

        // Receipt list
        var items = report.report_receipts || [];
        if (items.length > 0) {
          body.push(m('div', {
            style: {
              background: '#fff', borderRadius: '10px', padding: '14px',
              boxShadow: '0 1px 3px rgba(0,0,0,0.08)', border: '1px solid #F4F5F7'
            }
          }, [
            m('div', { style: { fontSize: '13px', fontWeight: '600', color: '#5E6C84', marginBottom: '6px' } }, 'Receipts'),
            m('div', {}, items.map(function(item, idx) { return renderReceiptRow(item, idx); }))
          ]));
        }

        // Error
        if (error) {
          body.push(m(Components.ErrorBanner, { message: error, dismissable: true, ondismiss: function() { error = ''; } }));
        }

        // Counted cash input
        if (!acceptance_result) {
          body.push(m('div', {
            style: {
              background: '#fff', borderRadius: '10px', padding: '14px',
              boxShadow: '0 1px 3px rgba(0,0,0,0.08)', border: '1px solid #F4F5F7'
            }
          }, [
            m('div', { style: { fontSize: '13px', fontWeight: '600', color: '#5E6C84', marginBottom: '8px' } }, COPY.cash.report.accept.counted + ' (KES)'),
            m('input', {
              type: 'number', step: '0.01', min: '0', value: counted_amount_str,
              placeholder: '0.00',
              style: {
                width: '100%', padding: '12px', borderRadius: '6px', border: '1px solid #DFE1E6',
                fontSize: '20px', fontWeight: '700', color: '#172B4D', textAlign: 'center'
              },
              oninput: function(e) { counted_amount_str = e.target.value; }
            })
          ]));
        }

        // Variance display after acceptance
        if (acceptance_result) {
          var varMinor = acceptance_result.variance_minor;
          var hasVar = acceptance_result.has_variance;
          body.push(m('div', {
            style: {
              background: hasVar ? '#FFF7E6' : '#E3FCEF',
              borderRadius: '10px', padding: '16px',
              border: '1px solid ' + (hasVar ? '#FFE0B2' : '#ABF5D1'),
              textAlign: 'center'
            }
          }, [
            m('div', { style: { fontSize: '12px', fontWeight: '600', color: hasVar ? '#B8860B' : '#006644', marginBottom: '4px' } }, hasVar ? 'VARIANCE DETECTED' : 'NO VARIANCE'),
            m('div', { style: { fontSize: '24px', fontWeight: '700', color: hasVar ? (varMinor > 0 ? '#006644' : '#DE350B') : '#006644', marginBottom: '4px' } },
              (varMinor >= 0 ? '+' : '') + formatCurrency(varMinor, 'KES')
            ),
            m('div', { style: { fontSize: '13px', color: hasVar ? '#B8860B' : '#006644' } },
              hasVar ?
                (varMinor > 0 ? 'Over by ' : 'Short by ') + formatCurrency(Math.abs(varMinor), 'KES') :
                'Counted amount matches reported amount'
            )
          ]));
        }

        // Footer
        var footer = null;
        if (!acceptance_result) {
          footer = m('div', { class: 'sticky-footer', style: { background: '#fff', padding: '0 16px 16px' } }, [
            m('button', {
              disabled: is_submitting || !counted_amount_str,
              style: {
                width: '100%', padding: '14px 0', borderRadius: '8px', border: 'none',
                background: (!is_submitting && counted_amount_str) ? '#0052CC' : '#DFE1E6',
                color: (!is_submitting && counted_amount_str) ? '#fff' : '#97A0AF',
                fontSize: '15px', fontWeight: '600',
                cursor: (!is_submitting && counted_amount_str) ? 'pointer' : 'default',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px'
              },
              onclick: doAccept
            }, is_submitting ? [Spinner(14), ' Accepting...'] : COPY.cash.report.accept.submit)
          ]);
        } else {
          footer = m('div', { class: 'sticky-footer', style: { background: '#fff', padding: '0 16px 16px' } }, [
            m('button', {
              style: {
                width: '100%', padding: '14px 0', borderRadius: '8px', border: '1px solid #0052CC',
                background: '#fff', color: '#0052CC', fontSize: '15px', fontWeight: '600', cursor: 'pointer'
              },
              onclick: function() { m.route.set('/cash/reports/' + reportId); }
            }, 'View Report')
          ]);
        }

        return m(Layouts.DefaultMobileLayout, {
          header: [header],
          body: body,
          footer: footer,
          overlay: m(ToastBanner)
        });
      }
    };
  }

  // ========================================
  // ReconcileEmpties  (/cash/reconcile-empties)
  // ========================================
  function ReconcileEmpties() {
    var custody_items = [];
    var is_loading = true;
    var has_error = false;
    var is_reconciling = false;
    var reconciled = false;
    var error = '';

    function loadItems() {
      is_loading = true;
      has_error = false;
      error = '';
      Data.apiStub('GET /delivery/tasks/my').then(function(res) {
        if (res.status === 200) {
          var tasks = res.data.tasks || [];
          custody_items = [];
          tasks.forEach(function(task) {
            if (task.task_status === 'DELIVERED') {
              var order = task.order || {};
              var items = order.order_items || [];
              items.forEach(function(item) {
                custody_items.push({
                  task_id: task.task_id,
                  task_reference: task.task_reference,
                  outlet_name: task.outlet_name,
                  vendor_name: item.vendor_name,
                  size_code: item.size_code,
                  quantity: item.quantity,
                  status: 'RETURNED'
                });
              });
            }
          });
        } else {
          has_error = true;
        }
        is_loading = false;
        if (typeof m !== 'undefined') m.redraw();
      }).catch(function() {
        has_error = true;
        is_loading = false;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    function doReconcile() {
      is_reconciling = true;
      error = '';
      // Reconcile all delivered tasks
      var taskIds = [];
      var seen = {};
      custody_items.forEach(function(item) {
        if (!seen[item.task_id]) {
          seen[item.task_id] = true;
          taskIds.push(item.task_id);
        }
      });

      var promises = taskIds.map(function(id) {
        return Data.apiStub('POST /delivery/tasks/:id/custody/reconcile', { id: id });
      });

      Promise.all(promises).then(function(results) {
        is_reconciling = false;
        var allOk = results.every(function(r) { return r.status === 200; });
        if (allOk) {
          reconciled = true;
          showToast(COPY.cash.reconcile.success);
        } else {
          error = COPY.common.error.server;
        }
        if (typeof m !== 'undefined') m.redraw();
      }).catch(function() {
        is_reconciling = false;
        error = COPY.common.error.network;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    function renderCustodyRow(item, idx) {
      return m('div', {
        key: idx,
        style: {
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          padding: '10px 0', borderBottom: '1px solid #F4F5F7',
          fontSize: '14px', color: '#172B4D'
        }
      }, [
        m('div', {}, [
          m('div', { style: { fontWeight: '600', marginBottom: '2px' } }, item.vendor_name + ' ' + item.size_code + ' \u00D7 ' + item.quantity),
          m('div', { style: { fontSize: '12px', color: '#5E6C84' } }, item.task_reference + ' \u00B7 ' + item.outlet_name)
        ]),
        m(Components.StatusBadge, { status: item.status, label: 'Returned' })
      ]);
    }

    return {
      oninit: loadItems,
      view: function() {
        var header = m(SubHeader(COPY.cash.reconcile.title, '/'));

        if (is_loading) {
          return m(Layouts.DefaultMobileLayout, {
            header: [header],
            body: [m(Components.SkeletonLoader, { count: 3, type: 'card', visible: true })],
            overlay: m(ToastBanner)
          });
        }

        if (has_error) {
          return m(Layouts.DefaultMobileLayout, {
            header: [header],
            body: [m(Components.ErrorBanner, {
              message: COPY.common.error.server,
              retryAction: loadItems,
              retryLabel: COPY.common.retry,
              dismissable: false
            })],
            overlay: m(ToastBanner)
          });
        }

        var body = [];

        if (reconciled) {
          body.push(m('div', {
            style: {
              background: '#E3FCEF', borderRadius: '10px', padding: '14px',
              border: '1px solid #ABF5D1', display: 'flex', alignItems: 'center', gap: '10px'
            }
          }, [
            m('span', { style: { fontSize: '20px' } }, '\u2705'),
            m('div', {}, [
              m('div', { style: { fontSize: '15px', fontWeight: '700', color: '#006644' } }, COPY.cash.reconcile.success),
              m('div', { style: { fontSize: '13px', color: '#006644' } }, COPY.cash.reconcile.message)
            ])
          ]));
        }

        if (!custody_items.length && !reconciled) {
          body.push(m(Components.EmptyState, {
            icon: '\uD83D\uDCE6',
            title: 'No empty returns',
            subtitle: 'There are no delivered tasks with empty cylinder returns to reconcile.'
          }));
          return m(Layouts.DefaultMobileLayout, {
            header: [header],
            body: body,
            footer: m(Layouts.TabShell),
            overlay: m(ToastBanner)
          });
        }

        if (custody_items.length > 0) {
          body.push(m('div', {
            style: {
              background: '#fff', borderRadius: '10px', padding: '14px',
              boxShadow: '0 1px 3px rgba(0,0,0,0.08)', border: '1px solid #F4F5F7'
            }
          }, [
            m('div', { style: { fontSize: '13px', fontWeight: '600', color: '#5E6C84', marginBottom: '8px' } }, 'Empty Returns (' + custody_items.length + ' items)'),
            m('div', {}, custody_items.map(function(item, idx) { return renderCustodyRow(item, idx); }))
          ]));
        }

        // Error
        if (error) {
          body.push(m(Components.ErrorBanner, { message: error, dismissable: true, ondismiss: function() { error = ''; } }));
        }

        // Footer reconcile button
        var footer = null;
        if (!reconciled && custody_items.length > 0) {
          footer = m('div', { class: 'sticky-footer', style: { background: '#fff', padding: '0 16px 16px' } }, [
            m('button', {
              disabled: is_reconciling,
              style: {
                width: '100%', padding: '14px 0', borderRadius: '8px', border: 'none',
                background: !is_reconciling ? '#0052CC' : '#DFE1E6',
                color: !is_reconciling ? '#fff' : '#97A0AF',
                fontSize: '15px', fontWeight: '600',
                cursor: !is_reconciling ? 'pointer' : 'default',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px'
              },
              onclick: doReconcile
            }, is_reconciling ? [Spinner(14), ' Reconciling...'] : 'Reconcile')
          ]);
        }

        return m(Layouts.DefaultMobileLayout, {
          header: [header],
          body: body,
          footer: footer,
          overlay: m(ToastBanner)
        });
      }
    };
  }

  // ========================================
  // Exports
  // ========================================
  return {
    CashReceiptList: CashReceiptList,
    CashLedger: CashLedger,
    CashReportsList: CashReportsList,
    CashReportNew: CashReportNew,
    CashReportSubmitted: CashReportSubmitted,
    CashReportAccept: CashReportAccept,
    ReconcileEmpties: ReconcileEmpties
  };
})();
