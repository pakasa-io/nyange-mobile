window.App = window.App || {};

window.App.ScreensOrdersOperator = (function() {
  var State = window.App.State;
  var Data = window.App.Data;
  var COPY = window.App.COPY;
  var Components = window.App.Components;
  var Layouts = window.App.Layouts;

  function relativeTime(isoString) {
    var now = new Date();
    var then = new Date(isoString);
    var diffMs = now - then;
    var diffMin = Math.floor(diffMs / 60000);
    var diffHr = Math.floor(diffMs / 3600000);
    var diffDay = Math.floor(diffMs / 86400000);

    if (diffMin < 1) return 'Just now';
    if (diffMin < 60) return diffMin + 'm ago';
    if (diffHr < 24) return diffHr + 'h ago';
    if (diffDay < 7) return diffDay + 'd ago';
    return diffDay + 'd ago';
  }

  function outletBanner(status) {
    if (status === 'SUSPENDED' || status === 'CLOSED') {
      return m('div', {
        style: {
          background: '#FFFAE6', color: '#FF8B00', padding: '10px 14px', borderRadius: '8px',
          fontSize: '13px', fontWeight: '600', textAlign: 'center', marginBottom: '12px'
        }
      }, 'Your outlet is ' + (status === 'SUSPENDED' ? 'suspended' : 'closed') + '. Incoming orders are not being routed.');
    }
    return null;
  }

  function orderCard(order, onclick) {
    var timestamp = order.order_created_at || order.created_at || '';
    var areaSummary = order.delivery_area_summary || order.delivery_locality || '';

    return m('div', {
      key: order.order_id,
      class: 'card card-tap pad-lg',
      onclick: function() { if (onclick) onclick(order.order_id); },
      style: { marginBottom: '10px' }
    }, [
      m('div', { class: 'hstack justify-between', style: { marginBottom: '6px' } }, [
        m('span', { style: { fontSize: '16px', fontWeight: '700', color: '#172B4D' } }, order.order_no || ''),
        m('div', { class: 'hstack gap-xs' }, [
          order.order_status ? m(Components.StatusBadge, { status: order.order_status }) : null,
          m('span', { style: { fontSize: '15px', fontWeight: '700', color: '#172B4D' } }, Data.formatMoney(order.order_total_minor, order.order_currency || 'KES'))
        ])
      ]),
      m('div', { class: 'hstack justify-between' }, [
        m('div', { style: { fontSize: '13px', color: '#5E6C84' } }, [
          areaSummary ? m('span', {}, areaSummary) : null,
          timestamp ? m('span', { style: { marginLeft: areaSummary ? '8px' : '0' } }, '\u2022 ' + relativeTime(timestamp)) : null
        ]),
        m('div')
      ])
    ]);
  }

  function itemRow(item) {
    var descParts = [];
    if (item.vendor_name) descParts.push(item.vendor_name);
    if (item.size_code) descParts.push(item.size_code);
    if (item.quantity) descParts.push('\u00d7' + item.quantity);

    return m('div', {
      key: item.product_id || (item.product_name + '_' + item.size_code),
      class: 'hstack justify-between',
      style: { padding: '10px 0', borderBottom: '1px solid #F4F5F7' }
    }, [
      m('div', { class: 'vstack gap-xs' }, [
        m('span', { style: { fontSize: '15px', fontWeight: '500', color: '#172B4D' } }, item.product_name || ''),
        m('span', { style: { fontSize: '13px', color: '#5E6C84' } }, descParts.join(' \u00d7 '))
      ]),
      item.line_total_minor ? m('span', { style: { fontSize: '14px', fontWeight: '600', color: '#172B4D' } }, Data.formatMoney(item.line_total_minor, item.currency || 'KES')) : null
    ]);
  }

  function BackButton(route) {
    return {
      view: function() {
        return m('button', {
          style: {
            background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer',
            color: '#0052CC', padding: '0', lineHeight: '1', alignSelf: 'flex-start'
          },
          onclick: function() { m.route.set(route); }
        }, '\u2190');
      }
    };
  }

  // ---------------------------------------------------------------------------
  // PendingPool
  // ---------------------------------------------------------------------------

  function PendingPool() {
    var orders = [];
    var is_loading = true;
    var is_refreshing = false;
    var has_error = false;
    var error_msg = '';
    var outlet_status = 'ACTIVE';

    function loadData() {
      is_loading = true;
      has_error = false;
      error_msg = '';

      Data.apiStub('GET /orders/pending').then(function(result) {
        if (result.status === 200) {
          orders = result.data.orders || [];
          outlet_status = result.data.outlet_status || 'ACTIVE';
        } else {
          has_error = true;
          error_msg = COPY.common.error.server;
        }
        is_loading = false;
        if (typeof m !== 'undefined') m.redraw();
      }).catch(function() {
        has_error = true;
        error_msg = COPY.common.error.network;
        is_loading = false;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    function refresh() {
      is_refreshing = true;
      Data.apiStub('GET /orders/pending').then(function(result) {
        if (result.status === 200) {
          orders = result.data.orders || [];
          outlet_status = result.data.outlet_status || 'ACTIVE';
          has_error = false;
        }
        is_refreshing = false;
        if (typeof m !== 'undefined') m.redraw();
      }).catch(function() {
        is_refreshing = false;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    function navigateToPreview(orderId) {
      m.route.set('/orders/pool/' + orderId);
    }

    return {
      oninit: function() {
        loadData();
      },
      view: function() {
        var body = [];

        if (has_error) {
          body.push(m(Components.ErrorBanner, {
            message: error_msg,
            retryAction: loadData,
            retryLabel: COPY.common.retry,
            dismissable: false
          }));
        }

        if (!has_error && outlet_status) {
          body.push(outletBanner(outlet_status));
        }

        if (is_loading && !is_refreshing) {
          body.push(m(Components.SkeletonLoader, { visible: true, count: 4, type: 'card' }));
        } else if (!has_error && orders.length === 0) {
          body.push(m(Components.EmptyState, {
            icon: '\uD83D\uDCE5',
            title: COPY.orders.pending_pool.empty
          }));
        } else if (!has_error) {
          body.push(orders.map(function(order) {
            return orderCard(order, navigateToPreview);
          }));
        }

        if (is_refreshing) {
          body.push(m('div', { style: { textAlign: 'center', padding: '8px', fontSize: '13px', color: '#97A0AF' } }, 'Refreshing\u2026'));
        }

        return m(Layouts.DefaultMobileLayout, {
          header: [
            m('div', { class: 'hstack justify-between items-center' }, [
              m('div', { style: { fontSize: '20px', fontWeight: '700', color: '#172B4D' } }, COPY.orders.pending_pool.title),
              m('button', {
                style: { background: 'none', border: 'none', fontSize: '18px', cursor: 'pointer', color: '#0052CC', padding: '4px' },
                onclick: function() { refresh(); }
              }, is_refreshing ? '\u23F3' : '\u21BB')
            ])
          ],
          body: [m('div', { class: 'vstack gap-sm' }, body)],
          footer: m(Layouts.TabShell)
        });
      }
    };
  }

  // ---------------------------------------------------------------------------
  // PendingPreview
  // ---------------------------------------------------------------------------

  function PendingPreview() {
    var order = null;
    var is_loading = true;
    var is_claiming = false;
    var claim_error = '';
    var dialog_visible = false;

    function loadData() {
      is_loading = true;
      var orderId = m.route.param('order_id');

      Data.apiStub('GET /orders/:id', { id: orderId }).then(function(result) {
        if (result.status === 200) {
          order = result.data;
        } else {
          order = null;
        }
        is_loading = false;
        if (typeof m !== 'undefined') m.redraw();
      }).catch(function() {
        is_loading = false;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    function handleClaim() {
      dialog_visible = true;
      if (typeof m !== 'undefined') m.redraw();
    }

    function confirmClaim() {
      is_claiming = true;
      claim_error = '';
      dialog_visible = false;

      Data.apiStub('POST /orders/:id/claim', { id: order.order_id }).then(function(result) {
        if (result.status === 200) {
          is_claiming = false;
          m.route.set('/orders/claimed/' + order.order_id);
        } else {
          is_claiming = false;
          claim_error = COPY.common.error.server;
          if (typeof m !== 'undefined') m.redraw();
        }
      }).catch(function() {
        is_claiming = false;
        claim_error = COPY.common.error.network;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    function cancelClaim() {
      dialog_visible = false;
      if (typeof m !== 'undefined') m.redraw();
    }

    return {
      oninit: function() {
        loadData();
      },
      view: function() {
        var body = [];

        if (is_loading) {
          body.push(m(Components.SkeletonLoader, { visible: true, count: 4, type: 'card' }));
        } else if (!order) {
          body.push(m(Components.ErrorBanner, {
            message: 'Order not found.',
            dismissable: false
          }));
        } else {
          body.push(
            m('div', { class: 'card pad-lg', style: { marginBottom: '10px' } }, [
              m('div', { class: 'hstack justify-between items-center', style: { marginBottom: '8px' } }, [
                m('span', { style: { fontSize: '18px', fontWeight: '700', color: '#172B4D' } }, order.order_no),
                m(Components.StatusBadge, { status: order.order_status || 'PENDING' })
              ]),
              m('div', { class: 'hstack justify-between' }, [
                m('span', { style: { fontSize: '14px', color: '#5E6C84' } }, COPY.orders.detail.total),
                m('span', { style: { fontSize: '18px', fontWeight: '700', color: '#172B4D' } }, Data.formatMoney(order.order_total_minor, order.order_currency || 'KES'))
              ]),
              order.payment_method && order.payment_method === 'CASH_ON_DELIVERY' ? m('div', { style: { fontSize: '12px', color: '#97A0AF', marginTop: '4px' } }, COPY.orders.detail.cod) : null
            ]),

            m('div', { class: 'card pad-lg' }, [
              m('div', { style: { fontSize: '14px', fontWeight: '600', color: '#5E6C84', marginBottom: '4px' } }, COPY.orders.detail.items),
              (order.order_items || []).map(function(item) {
                return itemRow(item);
              })
            ]),

            order.customer_note ? m('div', { class: 'card pad-lg' }, [
              m('div', { style: { fontSize: '14px', fontWeight: '600', color: '#5E6C84', marginBottom: '4px' } }, 'Customer Note'),
              m('div', { style: { fontSize: '14px', color: '#172B4D', whiteSpace: 'pre-wrap' } }, order.customer_note)
            ]) : null
          );
        }

        var footer = m('div', { class: 'vstack gap-sm' }, [
          claim_error ? m('div', {
            style: { color: '#DE350B', fontSize: '13px', textAlign: 'center', padding: '6px 0' }
          }, claim_error) : null,
          m(Components.PrimaryBtn, {
            label: COPY.orders.pending_pool.claim,
            enabled: !is_loading && !is_claiming && !!order,
            loading: is_claiming,
            onclick: handleClaim
          })
        ]);

        var overlay = m(Components.ConfirmationDialog, {
          open: dialog_visible,
          title: 'Claim Order',
          message: 'Claim this order?',
          confirmLabel: COPY.common.confirm,
          cancelLabel: COPY.common.cancel,
          onConfirm: confirmClaim,
          onCancel: cancelClaim
        });

        return m(Layouts.DefaultMobileLayout, {
          header: [
            m(BackButton, '/orders/pool')
          ],
          body: [m('div', { class: 'vstack gap-sm' }, body)],
          footer: is_loading ? null : footer,
          overlay: overlay
        });
      }
    };
  }

  // ---------------------------------------------------------------------------
  // ClaimedList
  // ---------------------------------------------------------------------------

  function ClaimedList() {
    var orders = [];
    var is_loading = true;
    var is_refreshing = false;
    var has_error = false;

    function loadData() {
      is_loading = true;
      has_error = false;

      Data.apiStub('GET /orders/my').then(function(result) {
        if (result.status === 200) {
          var all = result.data.orders || [];
          orders = all.filter(function(o) {
            var s = o.order_status;
            return s === 'CLAIMED' || s === 'READY_FOR_PICKUP';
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

    function refresh() {
      is_refreshing = true;
      Data.apiStub('GET /orders/my').then(function(result) {
        if (result.status === 200) {
          var all = result.data.orders || [];
          orders = all.filter(function(o) {
            var s = o.order_status;
            return s === 'CLAIMED' || s === 'READY_FOR_PICKUP';
          });
          has_error = false;
        }
        is_refreshing = false;
        if (typeof m !== 'undefined') m.redraw();
      }).catch(function() {
        is_refreshing = false;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    function navigateToDetail(orderId) {
      m.route.set('/orders/claimed/' + orderId);
    }

    return {
      oninit: function() {
        loadData();
      },
      view: function() {
        var body = [];

        if (has_error) {
          body.push(m(Components.ErrorBanner, {
            message: COPY.common.error.server,
            retryAction: loadData,
            retryLabel: COPY.common.retry,
            dismissable: false
          }));
        }

        if (is_loading && !is_refreshing) {
          body.push(m(Components.SkeletonLoader, { visible: true, count: 4, type: 'card' }));
        } else if (!has_error && orders.length === 0) {
          body.push(m(Components.EmptyState, {
            icon: '\uD83D\uDCCB',
            title: COPY.orders.claimed.empty
          }));
        } else if (!has_error) {
          body.push(orders.map(function(order) {
            return orderCard(order, navigateToDetail);
          }));
        }

        if (is_refreshing) {
          body.push(m('div', { style: { textAlign: 'center', padding: '8px', fontSize: '13px', color: '#97A0AF' } }, 'Refreshing\u2026'));
        }

        return m(Layouts.DefaultMobileLayout, {
          header: [
            m('div', { class: 'hstack justify-between items-center' }, [
              m('div', { style: { fontSize: '20px', fontWeight: '700', color: '#172B4D' } }, COPY.orders.claimed.title),
              m('button', {
                style: { background: 'none', border: 'none', fontSize: '18px', cursor: 'pointer', color: '#0052CC', padding: '4px' },
                onclick: function() { refresh(); }
              }, is_refreshing ? '\u23F3' : '\u21BB')
            ])
          ],
          body: [m('div', { class: 'vstack gap-sm' }, body)],
          footer: m(Layouts.TabShell)
        });
      }
    };
  }

  // ---------------------------------------------------------------------------
  // ClaimedDetail
  // ---------------------------------------------------------------------------

  function ClaimedDetail() {
    var order = null;
    var is_loading = true;
    var is_marking_ready = false;
    var is_cancelling = false;
    var action_error = '';
    var cancel_dialog_visible = false;

    var canMarkReady = false;
    var canCancelClaim = false;
    var isPostPickup = false;

    function computeFlags() {
      if (!order) return;
      var s = order.order_status;
      canMarkReady = (s === 'CLAIMED');
      canCancelClaim = (s === 'CLAIMED' || s === 'READY_FOR_PICKUP');
      isPostPickup = (s === 'OUT_FOR_DELIVERY' || s === 'DELIVERED' || s === 'DELIVERY_FAILED');
    }

    function loadData() {
      is_loading = true;
      var orderId = m.route.param('order_id');

      Data.apiStub('GET /orders/:id', { id: orderId }).then(function(result) {
        if (result.status === 200) {
          order = result.data;
          computeFlags();
        } else {
          order = null;
        }
        is_loading = false;
        if (typeof m !== 'undefined') m.redraw();
      }).catch(function() {
        is_loading = false;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    function handleMarkReady() {
      is_marking_ready = true;
      action_error = '';

      Data.apiStub('POST /orders/:id/ready', { id: order.order_id }).then(function(result) {
        if (result.status === 200) {
          order.order_status = 'READY_FOR_PICKUP';
          computeFlags();
          is_marking_ready = false;
          if (typeof m !== 'undefined') m.redraw();
        } else {
          is_marking_ready = false;
          action_error = COPY.common.error.server;
          if (typeof m !== 'undefined') m.redraw();
        }
      }).catch(function() {
        is_marking_ready = false;
        action_error = COPY.common.error.network;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    function handleCancelClaimClick() {
      cancel_dialog_visible = true;
      if (typeof m !== 'undefined') m.redraw();
    }

    function confirmCancelClaim() {
      is_cancelling = true;
      action_error = '';
      cancel_dialog_visible = false;

      Data.apiStub('POST /orders/:id/claim/cancel', { id: order.order_id }).then(function(result) {
        if (result.status === 200) {
          order.order_status = 'CANCELLED';
          computeFlags();
          is_cancelling = false;
          m.route.set('/orders/claimed');
        } else {
          is_cancelling = false;
          action_error = COPY.common.error.server;
          if (typeof m !== 'undefined') m.redraw();
        }
      }).catch(function() {
        is_cancelling = false;
        action_error = COPY.common.error.network;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    function cancelCancelClaim() {
      cancel_dialog_visible = false;
      if (typeof m !== 'undefined') m.redraw();
    }

    return {
      oninit: function() {
        loadData();
      },
      view: function() {
        var body = [];
        var busy = is_marking_ready || is_cancelling;

        if (is_loading) {
          body.push(m(Components.SkeletonLoader, { visible: true, count: 4, type: 'card' }));
        } else if (!order) {
          body.push(m(Components.ErrorBanner, {
            message: 'Order not found.',
            dismissable: false
          }));
        } else {
          body.push(
            m('div', { class: 'card pad-lg', style: { marginBottom: '10px' } }, [
              m('div', { class: 'hstack justify-between items-center', style: { marginBottom: '8px' } }, [
                m('span', { style: { fontSize: '18px', fontWeight: '700', color: '#172B4D' } }, order.order_no),
                m(Components.StatusBadge, { status: order.order_status })
              ]),
              m('div', { class: 'hstack justify-between' }, [
                m('span', { style: { fontSize: '14px', color: '#5E6C84' } }, COPY.orders.detail.total),
                m('span', { style: { fontSize: '18px', fontWeight: '700', color: '#172B4D' } }, Data.formatMoney(order.order_total_minor, order.order_currency || 'KES'))
              ]),
              order.payment_method && order.payment_method === 'CASH_ON_DELIVERY' ? m('div', { style: { fontSize: '12px', color: '#97A0AF', marginTop: '4px' } }, COPY.orders.detail.cod) : null
            ]),

            m('div', { class: 'card pad-lg' }, [
              m('div', { style: { fontSize: '14px', fontWeight: '600', color: '#5E6C84', marginBottom: '4px' } }, COPY.orders.detail.items),
              (order.order_items || []).map(function(item) {
                return itemRow(item);
              })
            ]),

            order.delivery_recipient_name || order.delivery_address_line1 || order.delivery_locality ? m('div', { class: 'card pad-lg' }, [
              m('div', { style: { fontSize: '14px', fontWeight: '600', color: '#5E6C84', marginBottom: '8px' } }, COPY.orders.detail.delivery_address),
              order.delivery_recipient_name ? m('div', { style: { fontSize: '15px', fontWeight: '600', color: '#172B4D', marginBottom: '4px' } }, order.delivery_recipient_name) : null,
              order.delivery_phone || order.delivery_recipient_phone ? m('div', { style: { fontSize: '14px', color: '#5E6C84', marginBottom: '4px' } }, order.delivery_phone || order.delivery_recipient_phone) : null,
              order.delivery_address_line1 ? m('div', { style: { fontSize: '14px', color: '#172B4D', marginBottom: '2px' } }, order.delivery_address_line1) : null,
              order.delivery_address_line2 ? m('div', { style: { fontSize: '14px', color: '#172B4D', marginBottom: '2px' } }, order.delivery_address_line2) : null,
              order.delivery_locality || order.delivery_city ? m('div', { style: { fontSize: '14px', color: '#172B4D' } },
                (order.delivery_locality || '') + (order.delivery_locality && order.delivery_city ? ', ' : '') + (order.delivery_city || '')
              ) : null
            ]) : null,

            order.customer_note ? m('div', { class: 'card pad-lg' }, [
              m('div', { style: { fontSize: '14px', fontWeight: '600', color: '#5E6C84', marginBottom: '4px' } }, 'Customer Note'),
              m('div', { style: { fontSize: '14px', color: '#172B4D', whiteSpace: 'pre-wrap' } }, order.customer_note)
            ]) : null
          );
        }

        var footer = null;
        if (!is_loading && order && !isPostPickup) {
          footer = m('div', { class: 'vstack gap-sm' }, [
            action_error ? m('div', {
              style: { color: '#DE350B', fontSize: '13px', textAlign: 'center', padding: '6px 0' }
            }, action_error) : null,
            canMarkReady ? m(Components.PrimaryBtn, {
              label: COPY.orders.claimed.mark_ready,
              enabled: !busy,
              loading: is_marking_ready,
              onclick: handleMarkReady
            }) : null,
            canCancelClaim ? m(Components.PrimaryBtn, {
              label: COPY.orders.claimed.cancel_claim,
              enabled: !busy,
              loading: is_cancelling,
              onclick: handleCancelClaimClick
            }) : null
          ]);
        } else if (!is_loading && order && isPostPickup) {
          footer = m('div', {
            style: { padding: '12px', textAlign: 'center', fontSize: '14px', color: '#97A0AF' }
          }, 'Order is ' + Components.mapStatusLabel(order.order_status));
        }

        var overlay = m(Components.ConfirmationDialog, {
          open: cancel_dialog_visible,
          title: COPY.orders.claimed.cancel_claim,
          message: 'Are you sure you want to cancel this claim? This will release the order back to the pool.',
          confirmLabel: 'Cancel Claim',
          cancelLabel: COPY.common.cancel,
          destructive: true,
          onConfirm: confirmCancelClaim,
          onCancel: cancelCancelClaim
        });

        return m(Layouts.DefaultMobileLayout, {
          header: [
            m(BackButton, '/orders/claimed')
          ],
          body: [m('div', { class: 'vstack gap-sm' }, body)],
          footer: footer,
          overlay: overlay
        });
      }
    };
  }

  return {
    PendingPool: PendingPool,
    PendingPreview: PendingPreview,
    ClaimedList: ClaimedList,
    ClaimedDetail: ClaimedDetail
  };
})();
