window.App = window.App || {};

window.App.ScreensDelivery = (function() {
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

  // ---- Shared render helpers ----
  function renderTaskItemCount(count) {
    return count + ' ' + (count === 1 ? 'cylinder' : 'cylinders');
  }

  function renderOrderItemsList(items, showPrice) {
    if (!items || !items.length) return null;
    return m('div', { class: 'vstack gap-xs', style: { width: '100%' } },
      items.map(function(item, idx) {
        return m('div', {
          key: idx,
          style: {
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            padding: '6px 0', borderBottom: idx < items.length - 1 ? '1px solid #F4F5F7' : 'none',
            fontSize: '14px', color: '#172B4D'
          }
        }, [
          m('span', {}, item.vendor_name + ' ' + item.size_code + ' \u00D7 ' + item.quantity),
          showPrice ? m('span', { style: { fontWeight: '600', color: '#0052CC' } }, formatCurrency(item.line_total_minor || item.unit_price_minor * item.quantity, item.currency || 'KES')) : null
        ]);
      })
    );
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
            }, COPY.common.back === 'Back' ? '\u2190' : '\u2190'),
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
  // TaskQueue  (/delivery/queue)
  // ========================================
  function TaskQueue() {
    var tasks = [];
    var is_loading = true;
    var is_refreshing = false;
    var has_error = false;
    var outlet_name = '';
    var assigning_task_id = null;
    var picking_up_task_id = null;
    var pullDist = 0;
    var ptr = null;

    function loadTasks() {
      if (!tasks.length) is_loading = true;
      else is_refreshing = true;
      has_error = false;
      Data.apiStub('GET /delivery/ready-orders').then(function(res) {
        if (res.status === 200) {
          tasks = res.data.tasks || [];
          outlet_name = tasks.length ? tasks[0].outlet_name : '';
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

    function assignTask(task) {
      assigning_task_id = task.task_id;
      Data.apiStub('POST /delivery/tasks/:id/assign', { id: task.task_id }).then(function(res) {
        assigning_task_id = null;
        if (res.status === 200) {
          m.route.set('/delivery/tasks/' + task.task_id);
        } else {
          has_error = true;
        }
        if (typeof m !== 'undefined') m.redraw();
      }).catch(function() {
        assigning_task_id = null;
        has_error = true;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    function pickupTask(task) {
      picking_up_task_id = task.task_id;
      Data.apiStub('POST /delivery/tasks/:id/pickup', { id: task.task_id }).then(function(res) {
        picking_up_task_id = null;
        if (res.status === 200) {
          m.route.set('/delivery/tasks/' + task.task_id);
        } else {
          has_error = true;
        }
        if (typeof m !== 'undefined') m.redraw();
      }).catch(function() {
        picking_up_task_id = null;
        has_error = true;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    function renderTaskCard(task) {
      var isAssigning = assigning_task_id === task.task_id;
      var isPickingUp = picking_up_task_id === task.task_id;

      return m('div', {
        key: task.task_id,
        style: {
          background: '#fff', borderRadius: '10px', padding: '14px',
          boxShadow: '0 1px 3px rgba(0,0,0,0.08)', border: '1px solid #F4F5F7'
        }
      }, [
        // Top row: ref + order badge
        m('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' } }, [
          m('span', { style: { fontSize: '15px', fontWeight: '700', color: '#172B4D' } }, task.task_reference),
          m('span', {
            style: {
              padding: '2px 8px', borderRadius: '4px', background: '#F4F5F7',
              fontSize: '12px', fontWeight: '600', color: '#5E6C84'
            }
          }, task.order_no)
        ]),

        // Outlet name
        m('div', { style: { fontSize: '13px', color: '#5E6C84', marginBottom: '6px' } }, task.outlet_name),

        // Info row: item count, total, area
        m('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '12px', marginBottom: '6px', fontSize: '13px', color: '#172B4D' } }, [
          m('span', {}, '\uD83D\uDCE6 ' + renderTaskItemCount(task.item_count)),
          m('span', { style: { fontWeight: '600', color: '#0052CC' } }, formatCurrency(task.total_minor, task.currency)),
          m('span', { style: { color: '#5E6C84' } }, '\uD83D\uDCCD ' + task.area_summary)
        ]),

        // Timestamp
        m('div', { style: { fontSize: '12px', color: '#97A0AF', marginBottom: '12px' } }, formatTimestamp(task.created_at)),

        // Action buttons
        m('div', { style: { display: 'flex', gap: '10px' } }, [
          m('button', {
            disabled: isAssigning || isPickingUp,
            style: {
              flex: 1, padding: '10px 0', borderRadius: '8px', border: '1px solid #0052CC',
              background: isAssigning ? '#DFE1E6' : '#fff',
              color: isAssigning ? '#97A0AF' : '#0052CC',
              fontSize: '14px', fontWeight: '600', cursor: (isAssigning || isPickingUp) ? 'default' : 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px'
            },
            onclick: function() { if (!isAssigning && !isPickingUp) assignTask(task); }
          }, isAssigning ? [Spinner(14), ' Assigning...'] : COPY.delivery.queue.assign),
          m('button', {
            disabled: isAssigning || isPickingUp,
            style: {
              flex: 1, padding: '10px 0', borderRadius: '8px', border: 'none',
              background: isPickingUp ? '#DFE1E6' : '#0052CC',
              color: isPickingUp ? '#97A0AF' : '#fff',
              fontSize: '14px', fontWeight: '600', cursor: (isAssigning || isPickingUp) ? 'default' : 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px'
            },
            onclick: function() { if (!isAssigning && !isPickingUp) pickupTask(task); }
          }, isPickingUp ? [Spinner(14), ' Picking up...'] : COPY.delivery.queue.pickup)
        ])
      ]);
    }

    return {
      oninit: function() {
        loadTasks();
      },
      oncreate: function(vnode) {
        var scrollEl = vnode.dom.querySelector('.scroll-view');
        if (scrollEl) {
          ptr = PullToRefresh(scrollEl, 60, function() {
            pullDist = 0;
            loadTasks();
          }, is_refreshing);
        }
      },
      onremove: function() {
        if (ptr) ptr.destroy();
      },
      view: function() {
        var header = m(SubHeader(COPY.delivery.queue.title, '/', COPY.delivery.my_tasks.title, '/delivery/my-tasks'));
        var body = [];

        if (is_loading) {
          body.push(m(Components.SkeletonLoader, { count: 3, type: 'card', visible: true }));
        } else if (has_error) {
          body.push(m(Components.ErrorBanner, {
            message: COPY.common.error.server,
            retryAction: loadTasks,
            retryLabel: COPY.common.retry,
            dismissable: false
          }));
        } else if (!tasks.length) {
          body.push(m(Components.EmptyState, {
            icon: '\uD83D\uDE9A',
            title: COPY.delivery.queue.empty,
            subtitle: ''
          }));
        } else {
          // Pull indicator
          if (is_refreshing) {
            body.push(m('div', {
              style: { textAlign: 'center', padding: '8px', fontSize: '13px', color: '#5E6C84' }
            }, [Spinner(16), ' Refreshing...']));
          } else if (pullDist > 0) {
            body.push(m('div', {
              style: {
                textAlign: 'center', padding: '8px', fontSize: '13px', color: '#97A0AF',
                transform: 'translateY(' + Math.min(pullDist * 0.3, 20) + 'px)'
              }
            }, pullDist >= 60 ? '\u2B06 Release to refresh' : '\u2193 Pull to refresh'));
          }

          body.push(m('div', { class: 'vstack gap-md' },
            tasks.map(function(t) { return renderTaskCard(t); })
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
  // MyTasks  (/delivery/my-tasks)
  // ========================================
  function MyTasks() {
    var tasks = [];
    var is_loading = true;
    var is_refreshing = false;
    var has_error = false;
    var pullDist = 0;
    var ptr = null;

    function loadTasks() {
      if (!tasks.length) is_loading = true;
      else is_refreshing = true;
      has_error = false;
      Data.apiStub('GET /delivery/tasks/my').then(function(res) {
        if (res.status === 200) {
          tasks = res.data.tasks || [];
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

    function renderTaskCard(task) {
      var statusColor = Components.mapStatusColor(task.task_status);
      var statusLabel = Components.mapStatusLabel(task.task_status);
      var actionHint = '';

      if (task.task_status === 'ASSIGNED') {
        actionHint = 'Tap to confirm pickup';
      } else if (task.task_status === 'PICKED_UP') {
        actionHint = 'Out for delivery \u2014 tap for actions';
      }

      return m('div', {
        key: task.task_id,
        style: {
          background: '#fff', borderRadius: '10px', padding: '14px',
          boxShadow: '0 1px 3px rgba(0,0,0,0.08)', border: '1px solid #F4F5F7',
          cursor: 'pointer'
        },
        onclick: function() { m.route.set('/delivery/tasks/' + task.task_id); }
      }, [
        // Top: ref + status badge
        m('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' } }, [
          m('span', { style: { fontSize: '15px', fontWeight: '700', color: '#172B4D' } }, task.task_reference),
          m(Components.StatusBadge, { status: task.task_status, label: statusLabel })
        ]),

        // Outlet + order
        m('div', { style: { fontSize: '13px', color: '#5E6C84', marginBottom: '6px' } }, task.outlet_name),
        m('div', { style: { fontSize: '12px', color: '#97A0AF', marginBottom: '6px' } }, task.order_no),

        // Info row
        m('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '12px', marginBottom: '6px', fontSize: '13px', color: '#172B4D' } }, [
          m('span', {}, '\uD83D\uDCE6 ' + renderTaskItemCount(task.item_count)),
          m('span', { style: { fontWeight: '600', color: '#0052CC' } }, formatCurrency(task.total_minor, task.currency)),
          m('span', { style: { color: '#5E6C84' } }, '\uD83D\uDCCD ' + task.area_summary)
        ]),

        // Timestamps
        m('div', { style: { fontSize: '12px', color: '#97A0AF', marginBottom: '8px' } }, [
          m('span', {}, 'Created ' + formatTimestamp(task.created_at)),
          task.assigned_at ? m('span', {}, ' \u00B7 Assigned ' + formatTimestamp(task.assigned_at)) : null
        ]),

        // Action hint
        actionHint ? m('div', {
          style: {
            padding: '6px 0 0', borderTop: '1px solid #F4F5F7',
            fontSize: '12px', fontWeight: '600', color: statusColor === 'amber' ? '#B8860B' : '#6B46C1'
          }
        }, actionHint) : null
      ]);
    }

    return {
      oninit: function() {
        loadTasks();
      },
      oncreate: function(vnode) {
        var scrollEl = vnode.dom.querySelector('.scroll-view');
        if (scrollEl) {
          ptr = PullToRefresh(scrollEl, 60, function() {
            pullDist = 0;
            loadTasks();
          }, is_refreshing);
        }
      },
      onremove: function() {
        if (ptr) ptr.destroy();
      },
      view: function() {
        var header = m(SubHeader(COPY.delivery.my_tasks.title, '/', COPY.delivery.queue.title, '/delivery/queue'));
        var body = [];

        if (is_loading) {
          body.push(m(Components.SkeletonLoader, { count: 3, type: 'card', visible: true }));
        } else if (has_error) {
          body.push(m(Components.ErrorBanner, {
            message: COPY.common.error.server,
            retryAction: loadTasks,
            retryLabel: COPY.common.retry,
            dismissable: false
          }));
        } else if (!tasks.length) {
          body.push(m(Components.EmptyState, {
            icon: '\uD83D\uDCE6',
            title: COPY.delivery.my_tasks.empty,
            subtitle: 'Visit the queue to pick up new tasks.',
            actionLabel: 'Go to Queue',
            actionFn: function() { m.route.set('/delivery/queue'); }
          }));
        } else {
          if (is_refreshing) {
            body.push(m('div', {
              style: { textAlign: 'center', padding: '8px', fontSize: '13px', color: '#5E6C84' }
            }, [Spinner(16), ' Refreshing...']));
          } else if (pullDist > 0) {
            body.push(m('div', {
              style: {
                textAlign: 'center', padding: '8px', fontSize: '13px', color: '#97A0AF',
                transform: 'translateY(' + Math.min(pullDist * 0.3, 20) + 'px)'
              }
            }, pullDist >= 60 ? '\u2B06 Release to refresh' : '\u2193 Pull to refresh'));
          }

          body.push(m('div', { class: 'vstack gap-md' },
            tasks.map(function(t) { return renderTaskCard(t); })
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
  // TaskDetail  (/delivery/tasks/:task_id)
  // ========================================
  function TaskDetail() {
    var task = null;
    var is_loading = true;
    var is_transitioning = false;
    var error_msg = '';
    var tskId = null;

    function loadTask() {
      is_loading = true;
      error_msg = '';
      tskId = m.route.param('task_id');
      Data.apiStub('GET /delivery/tasks/:id', { id: tskId }).then(function(res) {
        if (res.status === 200) {
          task = res.data;
        } else {
          error_msg = COPY.common.error.generic;
        }
        is_loading = false;

        // Check for toast from child screens
        var toastParam = m.route.param('toast');
        if (toastParam) showToast(toastParam);

        if (typeof m !== 'undefined') m.redraw();
      }).catch(function() {
        error_msg = COPY.common.error.network;
        is_loading = false;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    function isSelfAssigned() {
      return task && (task.assigned_agent_name === 'You' || task.assigned_agent_name === null);
    }

    function hasGrant() {
      return task && task.order_status === 'DELIVERED';
    }

    function canAssign() { return task && task.task_status === 'READY_FOR_PICKUP'; }
    function canPickup() { return task && task.task_status === 'READY_FOR_PICKUP'; }
    function canConfirmPickup() { return task && task.task_status === 'ASSIGNED' && isSelfAssigned(); }
    function canComplete() { return task && task.task_status === 'PICKED_UP' && isSelfAssigned(); }
    function canFail() { return task && task.task_status === 'PICKED_UP' && isSelfAssigned(); }
    function canReconcile() { return task && task.task_status === 'DELIVERED' && hasGrant(); }

    function doAssign() {
      is_transitioning = true;
      Data.apiStub('POST /delivery/tasks/:id/assign', { id: tskId }).then(function(res) {
        is_transitioning = false;
        if (res.status === 200) {
          showToast('Task assigned to you');
          loadTask();
        } else {
          error_msg = COPY.common.error.server;
        }
        if (typeof m !== 'undefined') m.redraw();
      }).catch(function() {
        is_transitioning = false;
        error_msg = COPY.common.error.network;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    function doPickup() {
      is_transitioning = true;
      Data.apiStub('POST /delivery/tasks/:id/pickup', { id: tskId }).then(function(res) {
        is_transitioning = false;
        if (res.status === 200) {
          showToast('Cylinders picked up');
          loadTask();
        } else {
          error_msg = COPY.common.error.server;
        }
        if (typeof m !== 'undefined') m.redraw();
      }).catch(function() {
        is_transitioning = false;
        error_msg = COPY.common.error.network;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    function renderStatusSection() {
      var statusLabel = Components.mapStatusLabel(task.task_status);
      return m('div', {
        style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }
      }, [
        m('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } }, [
          m('span', { style: { fontSize: '13px', color: '#5E6C84' } }, 'Status'),
          m(Components.StatusBadge, { status: task.task_status, label: statusLabel })
        ]),
        m('span', { style: { fontSize: '14px', fontWeight: '700', color: '#172B4D' } }, task.task_reference)
      ]);
    }

    function renderOrderSection() {
      var order = task.order;
      if (!order) return null;
      var statusLabel = Components.mapStatusLabel(order.order_status);
      return m('div', {
        style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }
      }, [
        m('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } }, [
          m('span', { style: { fontSize: '13px', color: '#5E6C84' } }, 'Order'),
          m('span', { style: { fontSize: '14px', fontWeight: '600', color: '#172B4D' } }, order.order_no)
        ]),
        m(Components.StatusBadge, { status: order.order_status, label: statusLabel })
      ]);
    }

    function renderOutletSection() {
      return m('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } }, [
        m('span', { style: { fontSize: '13px', color: '#5E6C84' } }, 'Outlet'),
        m('span', { style: { fontSize: '14px', fontWeight: '600', color: '#172B4D' } }, task.outlet_name)
      ]);
    }

    function renderItemsSection() {
      var order = task.order;
      if (!order || !order.order_items) return null;
      return m('div', { class: 'vstack gap-xs' }, [
        m('div', { style: { fontSize: '13px', fontWeight: '600', color: '#5E6C84', marginBottom: '4px' } }, 'Items to Deliver'),
        renderOrderItemsList(order.order_items, false)
      ]);
    }

    function renderAssignmentInfo() {
      if (task.task_status === 'READY_FOR_PICKUP') return null;
      return m('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } }, [
        m('span', { style: { fontSize: '13px', color: '#5E6C84' } }, 'Assigned to'),
        m('span', { style: { fontSize: '14px', fontWeight: '600', color: '#172B4D' } }, task.assigned_agent_name || 'You')
      ]);
    }

    function renderTimestamps() {
      var lines = [];
      if (task.created_at) lines.push(m('div', {}, 'Created: ' + formatTimestamp(task.created_at)));
      if (task.assigned_at) lines.push(m('div', {}, 'Assigned: ' + formatTimestamp(task.assigned_at)));
      if (task.picked_up_at) lines.push(m('div', {}, 'Picked up: ' + formatTimestamp(task.picked_up_at)));
      if (task.delivered_at) lines.push(m('div', {}, 'Delivered: ' + formatTimestamp(task.delivered_at)));
      if (task.failed_at) lines.push(m('div', {}, 'Failed: ' + formatTimestamp(task.failed_at)));

      if (!lines.length) return null;
      return m('div', { class: 'vstack gap-xs' }, [
        m('div', { style: { fontSize: '13px', fontWeight: '600', color: '#5E6C84', marginBottom: '2px' } }, 'Timeline'),
        m('div', { style: { fontSize: '13px', color: '#5E6C84' } }, lines)
      ]);
    }

    function renderDeliveryAddress() {
      if (task.task_status !== 'PICKED_UP' && task.task_status !== 'OUT_FOR_DELIVERY' && task.task_status !== 'DELIVERED' && task.task_status !== 'DELIVERY_FAILED') return null;

      var parts = [];
      if (task.delivery_recipient_name) parts.push(task.delivery_recipient_name);
      if (task.delivery_address_line1) parts.push(task.delivery_address_line1);
      if (task.delivery_locality) parts.push(task.delivery_locality);
      if (task.delivery_city) parts.push(task.delivery_city);

      if (!parts.length) return null;
      return m('div', { class: 'vstack gap-xs' }, [
        m('div', { style: { fontSize: '13px', fontWeight: '600', color: '#5E6C84', marginBottom: '2px' } }, 'Delivery Address'),
        m('div', { style: { fontSize: '14px', color: '#172B4D', lineHeight: '1.5' } }, parts.map(function(p, i) {
          return m('div', { key: i }, p);
        }))
      ]);
    }

    function renderCOD() {
      if (task.task_status !== 'PICKED_UP' && task.task_status !== 'OUT_FOR_DELIVERY') return null;
      if (!isSelfAssigned()) return null;
      if (!task.cod_amount_minor) return null;

      return m('div', {
        style: {
          background: '#FFF7E6', borderRadius: '8px', padding: '12px',
          border: '1px solid #FFE0B2'
        }
      }, [
        m('div', { style: { fontSize: '12px', fontWeight: '600', color: '#B8860B', marginBottom: '4px' } }, 'CASH ON DELIVERY'),
        m('div', { style: { fontSize: '22px', fontWeight: '700', color: '#172B4D' } }, formatCurrency(task.cod_amount_minor, task.currency || 'KES'))
      ]);
    }

    function renderFooter() {
      var buttons = [];

      if (is_transitioning) {
        buttons.push(m('div', {
          style: { textAlign: 'center', padding: '12px', fontSize: '14px', color: '#5E6C84', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }
        }, [Spinner(16), ' Processing...']));
      } else if (canAssign() || canPickup()) {
        if (canAssign()) {
          buttons.push(m('button', {
            style: {
              flex: 1, padding: '12px 0', borderRadius: '8px', border: '1px solid #0052CC',
              background: '#fff', color: '#0052CC', fontSize: '14px', fontWeight: '600', cursor: 'pointer'
            },
            onclick: doAssign
          }, 'Assign to Me'));
        }
        if (canPickup()) {
          buttons.push(m('button', {
            style: {
              flex: 1, padding: '12px 0', borderRadius: '8px', border: 'none',
              background: '#0052CC', color: '#fff', fontSize: '14px', fontWeight: '600', cursor: 'pointer'
            },
            onclick: doPickup
          }, 'Pick Up'));
        }
      } else if (canConfirmPickup()) {
        buttons.push(m('button', {
          style: {
            width: '100%', padding: '14px 0', borderRadius: '8px', border: 'none',
            background: '#6554C0', color: '#fff', fontSize: '15px', fontWeight: '600', cursor: 'pointer'
          },
          onclick: function() { m.route.set('/delivery/tasks/' + tskId + '/pickup'); }
        }, COPY.delivery.task.pickup_confirm));
      } else if (canComplete() || canFail()) {
        buttons.push(m('button', {
          style: {
            flex: 1, padding: '14px 0', borderRadius: '8px', border: 'none',
            background: '#006644', color: '#fff', fontSize: '15px', fontWeight: '600', cursor: 'pointer'
          },
          onclick: function() { m.route.set('/delivery/tasks/' + tskId + '/complete'); }
        }, COPY.delivery.task.complete));
        buttons.push(m('button', {
          style: {
            flex: 1, padding: '14px 0', borderRadius: '8px', border: 'none',
            background: '#DE350B', color: '#fff', fontSize: '15px', fontWeight: '600', cursor: 'pointer'
          },
          onclick: function() { m.route.set('/delivery/tasks/' + tskId + '/fail'); }
        }, COPY.delivery.task.fail));
      } else if (canReconcile()) {
        buttons.push(m('button', {
          style: {
            width: '100%', padding: '14px 0', borderRadius: '8px', border: 'none',
            background: '#0052CC', color: '#fff', fontSize: '15px', fontWeight: '600', cursor: 'pointer'
          },
          onclick: function() {
            Data.apiStub('POST /delivery/tasks/:id/custody/reconcile', { id: tskId }).then(function(res) {
              if (res.status === 200) showToast('Empty returns reconciled');
              if (typeof m !== 'undefined') m.redraw();
            });
          }
        }, COPY.delivery.task.reconcile));
      }

      if (!buttons.length) return null;

      return m('div', {
        style: {
          display: 'flex', gap: '10px', padding: '12px 4px 0',
          borderTop: '1px solid #F4F5F7'
        }
      }, buttons);
    }

    return {
      oninit: loadTask,
      view: function() {
        var header = m(SubHeader('Task Detail', '/delivery/queue'));

        if (is_loading) {
          return m(Layouts.DefaultMobileLayout, {
            header: [header],
            body: [m(Components.SkeletonLoader, { count: 6, type: 'line', visible: true })],
            overlay: m(ToastBanner)
          });
        }

        if (error_msg) {
          return m(Layouts.DefaultMobileLayout, {
            header: [header],
            body: [m(Components.ErrorBanner, {
              message: error_msg,
              retryAction: loadTask,
              retryLabel: COPY.common.retry,
              dismissable: false
            })],
            overlay: m(ToastBanner)
          });
        }

        if (!task) {
          return m(Layouts.DefaultMobileLayout, {
            header: [header],
            body: [m(Components.EmptyState, {
              icon: '\u2753',
              title: 'Task not found',
              subtitle: 'This delivery task could not be loaded.'
            })],
            overlay: m(ToastBanner)
          });
        }

        var sections = [
          renderStatusSection(),
          renderOrderSection(),
          renderOutletSection(),
          renderItemsSection(),
          renderAssignmentInfo(),
          renderTimestamps(),
          renderDeliveryAddress(),
          renderCOD()
        ].filter(Boolean);

        var body = [];
        sections.forEach(function(s, i) {
          body.push(m('div', {
            key: 's' + i,
            style: {
              background: '#fff', borderRadius: '10px', padding: '14px',
              boxShadow: '0 1px 3px rgba(0,0,0,0.08)', border: '1px solid #F4F5F7'
            }
          }, s));
        });

        return m(Layouts.DefaultMobileLayout, {
          header: [header],
          body: body,
          footer: renderFooter() ? m('div', { class: 'sticky-footer', style: { background: '#fff', padding: '0 16px 16px' } }, renderFooter()) : null,
          overlay: m(ToastBanner)
        });
      }
    };
  }

  // ========================================
  // PickupConfirm  (/delivery/tasks/:task_id/pickup)
  // ========================================
  function PickupConfirm() {
    var task = null;
    var is_loading = true;
    var itemsAcked = false;
    var is_confirming = false;
    var error = '';

    function loadData() {
      var tskId = m.route.param('task_id');
      is_loading = true;
      error = '';
      Data.apiStub('GET /delivery/tasks/:id', { id: tskId }).then(function(res) {
        if (res.status === 200) {
          task = res.data;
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

    function doConfirm() {
      if (!itemsAcked) return;
      var tskId = m.route.param('task_id');
      is_confirming = true;
      error = '';
      Data.apiStub('POST /delivery/tasks/:id/pickup', { id: tskId }).then(function(res) {
        is_confirming = false;
        if (res.status === 200) {
          showToast('Pickup confirmed');
          m.route.set('/delivery/tasks/' + tskId);
        } else {
          error = COPY.common.error.server;
        }
        if (typeof m !== 'undefined') m.redraw();
      }).catch(function() {
        is_confirming = false;
        error = COPY.common.error.network;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    function totalCylinders() {
      if (!task || !task.order || !task.order.order_items) return 0;
      return task.order.order_items.reduce(function(sum, item) { return sum + (item.quantity || 0); }, 0);
    }

    return {
      oninit: loadData,
      view: function() {
        var header = m('div', { style: { fontSize: '18px', fontWeight: '700', color: '#172B4D', marginBottom: '8px' } }, 'Confirm Pickup');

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
            body: [m(Components.ErrorBanner, { message: error, retryAction: loadData, retryLabel: COPY.common.retry, dismissable: false })],
            overlay: m(ToastBanner)
          });
        }

        if (!task) return m('div');

        var order = task.order || {};
        var items = order.order_items || [];

        return m(Layouts.DefaultMobileLayout, {
          header: [header],
          body: [
            // Drag handle
            m('div', {
              style: {
                width: '36px', height: '4px', borderRadius: '2px', background: '#DFE1E6',
                margin: '0 auto 12px'
              }
            }),

            // Context card
            m('div', {
              style: {
                background: '#fff', borderRadius: '10px', padding: '14px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.08)', border: '1px solid #F4F5F7'
              }
            }, [
              m('div', { style: { fontSize: '14px', fontWeight: '600', color: '#172B4D', marginBottom: '4px' } }, task.outlet_name),
              m('div', { style: { fontSize: '13px', color: '#5E6C84' } }, 'Order ' + (order.order_no || '--'))
            ]),

            // Items to collect
            m('div', {
              style: {
                background: '#fff', borderRadius: '10px', padding: '14px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.08)', border: '1px solid #F4F5F7'
              }
            }, [
              m('div', { style: { fontSize: '13px', fontWeight: '600', color: '#5E6C84', marginBottom: '10px' } }, 'Items to Collect'),
              m('div', { class: 'vstack gap-sm' },
                items.map(function(item, idx) {
                  return m('div', {
                    key: idx,
                    style: {
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      padding: '8px 0', borderBottom: idx < items.length - 1 ? '1px solid #F4F5F7' : 'none',
                      fontSize: '14px', color: '#172B4D'
                    }
                  }, [
                    m('span', {}, item.vendor_name + ' ' + item.size_code + ' \u00D7 ' + item.quantity),
                    m('span', { style: { color: '#5E6C84' } }, item.quantity + ' cyl')
                  ]);
                })
              ),
              m('div', {
                style: {
                  marginTop: '10px', padding: '10px', background: '#F4F5F7', borderRadius: '6px',
                  fontSize: '15px', fontWeight: '700', color: '#172B4D', display: 'flex', justifyContent: 'space-between'
                }
              }, [
                m('span', {}, 'Total Cylinders'),
                m('span', {}, totalCylinders())
              ])
            ]),

            // Error banner
            error ? m(Components.ErrorBanner, { message: error, dismissable: true, ondismiss: function() { error = ''; } }) : null,

            // Checkbox
            m('div', {
              style: {
                background: '#fff', borderRadius: '10px', padding: '14px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.08)', border: '1px solid #F4F5F7'
              }
            }, [
              m('label', {
                style: { display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }
              }, [
                m('input', {
                  type: 'checkbox', checked: itemsAcked,
                  style: { width: '18px', height: '18px' },
                  onchange: function(e) { itemsAcked = e.target.checked; }
                }),
                m('span', { style: { fontSize: '14px', color: '#172B4D' } }, COPY.delivery.task.pickup_message)
              ])
            ]),

            // Confirm button
            m('div', { style: { display: 'flex', gap: '10px', paddingTop: '8px' } }, [
              m('button', {
                style: {
                  flex: 1, padding: '12px 0', borderRadius: '8px', border: '1px solid #DFE1E6',
                  background: '#fff', color: '#172B4D', fontSize: '14px', fontWeight: '600', cursor: 'pointer'
                },
                onclick: function() { m.route.set('/delivery/tasks/' + m.route.param('task_id')); }
              }, COPY.common.cancel),
              m('button', {
                disabled: !itemsAcked || is_confirming,
                style: {
                  flex: 1, padding: '12px 0', borderRadius: '8px', border: 'none',
                  background: (itemsAcked && !is_confirming) ? '#6554C0' : '#DFE1E6',
                  color: (itemsAcked && !is_confirming) ? '#fff' : '#97A0AF',
                  fontSize: '14px', fontWeight: '600',
                  cursor: (itemsAcked && !is_confirming) ? 'pointer' : 'default',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px'
                },
                onclick: doConfirm
              }, is_confirming ? [Spinner(14), ' Confirming...'] : COPY.delivery.task.pickup_confirm)
            ])
          ],
          overlay: m(ToastBanner)
        });
      }
    };
  }

  // ========================================
  // DeliveryComplete  (/delivery/tasks/:task_id/complete)
  // ========================================
  function DeliveryComplete() {
    var task = null;
    var is_loading = true;
    var codAmount = 0;
    var cashAck = false;
    var is_submitting = false;
    var error = '';
    var deliveryTimestamp = '';
    var swapLines = []; // { issued_label, selected_vendor_id, return_quantity }
    var vendors = [];

    function loadData() {
      var tskId = m.route.param('task_id');
      is_loading = true;
      error = '';
      vendors = Data.getStore('vendors') || [];

      Data.apiStub('GET /delivery/tasks/:id', { id: tskId }).then(function(res) {
        if (res.status === 200) {
          task = res.data;
          codAmount = task.cod_amount_minor || 0;

          var items = (task.order && task.order.order_items) ? task.order.order_items : [];
          swapLines = items.map(function(item) {
            return {
              issued_label: item.vendor_name + ' ' + item.size_code + ' \u00D7 ' + item.quantity,
              issued_qty: item.quantity || 0,
              selected_vendor_id: '',
              return_quantity: item.quantity || 0
            };
          });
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

    function doSubmit() {
      if (!cashAck) return;
      // Validate swaps: all must have vendor selected if quantity > 0
      for (var i = 0; i < swapLines.length; i++) {
        if (swapLines[i].return_quantity > 0 && !swapLines[i].selected_vendor_id) {
          error = 'Please select returned brand for all items with returned cylinders.';
          if (typeof m !== 'undefined') m.redraw();
          return;
        }
      }

      var tskId = m.route.param('task_id');
      is_submitting = true;
      error = '';
      Data.apiStub('POST /delivery/tasks/:id/deliver', {
        id: tskId,
        cod_amount_minor: codAmount,
        swaps: swapLines.filter(function(s) { return s.return_quantity > 0; }).map(function(s) {
          return { vendor_id: s.selected_vendor_id, quantity: s.return_quantity };
        }),
        delivery_timestamp: deliveryTimestamp || undefined
      }).then(function(res) {
        is_submitting = false;
        if (res.status === 200) {
          showToast('Delivery completed');
          m.route.set('/delivery/tasks/' + tskId);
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

    return {
      oninit: loadData,
      view: function() {
        var header = m(SubHeader(COPY.delivery.complete.title, '/delivery/tasks/' + m.route.param('task_id')));
        var tskId = m.route.param('task_id');

        if (is_loading) {
          return m(Layouts.DefaultMobileLayout, {
            header: [header],
            body: [m(Components.SkeletonLoader, { count: 5, type: 'line', visible: true })],
            overlay: m(ToastBanner)
          });
        }

        if (!task) return m('div');

        var order = task.order || {};
        var body = [];

        // Context
        body.push(m('div', {
          style: {
            background: '#fff', borderRadius: '10px', padding: '14px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.08)', border: '1px solid #F4F5F7'
          }
        }, [
          m('div', { style: { fontSize: '13px', color: '#5E6C84', marginBottom: '2px' } }, 'Order'),
          m('div', { style: { fontSize: '15px', fontWeight: '700', color: '#172B4D' } }, order.order_no || '--')
        ]));

        // COD section
        body.push(m('div', {
          style: {
            background: '#FFF7E6', borderRadius: '10px', padding: '16px',
            border: '1px solid #FFE0B2', textAlign: 'center'
          }
        }, [
          m('div', { style: { fontSize: '12px', fontWeight: '600', color: '#B8860B', marginBottom: '6px' } }, COPY.delivery.complete.cod_amount),
          m('div', { style: { fontSize: '28px', fontWeight: '700', color: '#172B4D', marginBottom: '4px' } }, formatCurrency(codAmount, task.currency || 'KES')),
          m('div', { style: { fontSize: '13px', color: '#B8860B' } }, 'Cash on Delivery')
        ]));

        // Swap section
        if (swapLines.length > 0) {
          var swapRows = swapLines.map(function(line, idx) {
            return m('div', {
              key: idx,
              style: {
                padding: '10px 0', borderBottom: idx < swapLines.length - 1 ? '1px solid #F4F5F7' : 'none'
              }
            }, [
              m('div', { style: { fontSize: '13px', color: '#5E6C84', marginBottom: '8px' } },
                'Issued: ' + line.issued_label
              ),
              m('div', { style: { display: 'flex', gap: '8px' } }, [
                m('select', {
                  value: line.selected_vendor_id,
                  style: {
                    flex: 1, padding: '8px 10px', borderRadius: '6px', border: '1px solid #DFE1E6',
                    fontSize: '13px', color: '#172B4D', background: '#fff'
                  },
                  onchange: function(e) { line.selected_vendor_id = e.target.value; }
                }, [
                  m('option', { value: '' }, COPY.delivery.complete.returned_vendor),
                  vendors.map(function(v) {
                    return m('option', { value: v.vendor_id }, v.vendor_name);
                  })
                ]),
                m('input', {
                  type: 'number', min: 0, max: line.issued_qty, value: line.return_quantity,
                  placeholder: COPY.delivery.complete.returned_quantity,
                  style: {
                    width: '70px', padding: '8px', borderRadius: '6px', border: '1px solid #DFE1E6',
                    fontSize: '13px', color: '#172B4D', textAlign: 'center'
                  },
                  oninput: function(e) {
                    var v = parseInt(e.target.value) || 0;
                    line.return_quantity = Math.max(0, Math.min(v, line.issued_qty));
                  }
                })
              ])
            ]);
          });

          body.push(m('div', {
            style: {
              background: '#fff', borderRadius: '10px', padding: '14px',
              boxShadow: '0 1px 3px rgba(0,0,0,0.08)', border: '1px solid #F4F5F7'
            }
          }, [
            m('div', { style: { fontSize: '13px', fontWeight: '600', color: '#5E6C84', marginBottom: '4px' } }, COPY.delivery.complete.swap_title),
            m('div', {}, swapRows)
          ]));
        }

        // Error
        if (error) {
          body.push(m(Components.ErrorBanner, { message: error, dismissable: true, ondismiss: function() { error = ''; } }));
        }

        // Cash acknowledgment
        body.push(m('div', {
          style: {
            background: '#fff', borderRadius: '10px', padding: '14px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.08)', border: '1px solid #F4F5F7'
          }
        }, [
          m('label', {
            style: { display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }
          }, [
            m('input', {
              type: 'checkbox', checked: cashAck,
              style: { width: '18px', height: '18px' },
              onchange: function(e) { cashAck = e.target.checked; }
            }),
            m('span', { style: { fontSize: '14px', color: '#172B4D' } },
              COPY.delivery.complete.cash_ack.replace('{amount}', formatCurrency(codAmount, task.currency || 'KES')))
          ])
        ]));

        // Optional timestamp
        body.push(m('div', {
          style: {
            background: '#fff', borderRadius: '10px', padding: '14px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.08)', border: '1px solid #F4F5F7'
          }
        }, [
          m('div', { style: { fontSize: '13px', fontWeight: '600', color: '#5E6C84', marginBottom: '8px' } }, COPY.delivery.complete.timestamp),
          m('input', {
            type: 'datetime-local', value: deliveryTimestamp,
            style: {
              width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #DFE1E6',
              fontSize: '14px', color: '#172B4D'
            },
            oninput: function(e) { deliveryTimestamp = e.target.value; }
          })
        ]));

        // Footer
        var footer = m('div', { class: 'sticky-footer', style: { background: '#fff', padding: '0 16px 16px' } }, [
          m('button', {
            disabled: !cashAck || is_submitting,
            style: {
              width: '100%', padding: '14px 0', borderRadius: '8px', border: 'none',
              background: (cashAck && !is_submitting) ? '#006644' : '#DFE1E6',
              color: (cashAck && !is_submitting) ? '#fff' : '#97A0AF',
              fontSize: '15px', fontWeight: '600',
              cursor: (cashAck && !is_submitting) ? 'pointer' : 'default',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px'
            },
            onclick: doSubmit
          }, is_submitting ? [Spinner(14), ' Submitting...'] : COPY.delivery.complete.submit)
        ]);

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
  // DeliveryFailure  (/delivery/tasks/:task_id/fail)
  // ========================================
  function DeliveryFailure() {
    var task = null;
    var is_loading = true;
    var selectedReason = null;
    var is_submitting = false;
    var error = '';

    var FAILURE_REASONS = [
      { id: 'customer_unavailable', label: COPY.delivery.failure.reasons.customer_unavailable },
      { id: 'customer_refused', label: COPY.delivery.failure.reasons.customer_refused },
      { id: 'address_inaccessible', label: COPY.delivery.failure.reasons.address_inaccessible },
      { id: 'safety_risk', label: COPY.delivery.failure.reasons.safety_risk },
      { id: 'vehicle_issue', label: COPY.delivery.failure.reasons.vehicle_issue },
      { id: 'other', label: COPY.delivery.failure.reasons.other }
    ];

    function loadData() {
      var tskId = m.route.param('task_id');
      is_loading = true;
      error = '';
      Data.apiStub('GET /delivery/tasks/:id', { id: tskId }).then(function(res) {
        if (res.status === 200) {
          task = res.data;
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

    function cylinderCount() {
      if (!task || !task.order || !task.order.order_items) return 0;
      return task.order.order_items.reduce(function(s, i) { return s + (i.quantity || 0); }, 0);
    }

    function doSubmit() {
      if (!selectedReason) return;
      var tskId = m.route.param('task_id');
      is_submitting = true;
      error = '';
      Data.apiStub('POST /delivery/tasks/:id/fail', { id: tskId, reason: selectedReason }).then(function(res) {
        is_submitting = false;
        if (res.status === 200) {
          showToast('Delivery failure reported');
          m.route.set('/delivery/tasks/' + tskId);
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

    return {
      oninit: loadData,
      view: function() {
        var tskId = m.route.param('task_id');
        var header = m(SubHeader(COPY.delivery.failure.title, '/delivery/tasks/' + tskId));

        if (is_loading) {
          return m(Layouts.DefaultMobileLayout, {
            header: [header],
            body: [m(Components.SkeletonLoader, { count: 4, type: 'line', visible: true })],
            overlay: m(ToastBanner)
          });
        }

        if (!task) return m('div');

        var order = task.order || {};
        var body = [];

        // Context card
        body.push(m('div', {
          style: {
            background: '#fff', borderRadius: '10px', padding: '14px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.08)', border: '1px solid #F4F5F7'
          }
        }, [
          m('div', { style: { fontSize: '14px', fontWeight: '600', color: '#172B4D', marginBottom: '4px' } }, 'Order ' + (order.order_no || '--')),
          m('div', { style: { fontSize: '13px', color: '#5E6C84', marginBottom: '2px' } }, task.outlet_name),
          m('div', { style: { fontSize: '13px', color: '#5E6C84' } }, cylinderCount() + ' cylinders for delivery')
        ]));

        // Warning card
        body.push(m('div', {
          style: {
            background: '#FFEBE6', borderRadius: '10px', padding: '14px',
            border: '1px solid #FFBDAD'
          }
        }, [
          m('div', {
            style: { display: 'flex', alignItems: 'center', gap: '8px' }
          }, [
            m('span', { style: { fontSize: '18px' } }, '\u26A0\uFE0F'),
            m('span', { style: { fontSize: '14px', fontWeight: '600', color: '#DE350B' } }, 'This action cannot be undone')
          ])
        ]));

        // Reason radio group
        body.push(m('div', {
          style: {
            background: '#fff', borderRadius: '10px', padding: '14px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.08)', border: '1px solid #F4F5F7'
          }
        }, [
          m('div', { style: { fontSize: '13px', fontWeight: '600', color: '#5E6C84', marginBottom: '10px' } }, COPY.delivery.failure.reason),
          m('div', { class: 'vstack gap-sm' },
            FAILURE_REASONS.map(function(reason) {
              var isSelected = selectedReason === reason.id;
              return m('div', {
                key: reason.id,
                style: {
                  display: 'flex', alignItems: 'center', gap: '10px',
                  padding: '10px 12px', borderRadius: '8px',
                  background: isSelected ? '#F4F5F7' : '#fff',
                  border: '1px solid ' + (isSelected ? '#0052CC' : '#F4F5F7'),
                  cursor: 'pointer'
                },
                onclick: function() { selectedReason = reason.id; }
              }, [
                m('div', {
                  style: {
                    width: '18px', height: '18px', borderRadius: '50%',
                    border: '2px solid ' + (isSelected ? '#0052CC' : '#DFE1E6'),
                    background: isSelected ? '#0052CC' : '#fff',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    flexShrink: 0
                  }
                }, isSelected ? m('div', {
                  style: { width: '8px', height: '8px', borderRadius: '50%', background: '#fff' }
                }) : null),
                m('span', { style: { fontSize: '14px', color: '#172B4D' } }, reason.label)
              ]);
            })
          )
        ]));

        // Error
        if (error) {
          body.push(m(Components.ErrorBanner, { message: error, dismissable: true, ondismiss: function() { error = ''; } }));
        }

        // Footer
        var footer = m('div', { class: 'sticky-footer', style: { background: '#fff', padding: '0 16px 16px' } }, [
          m('button', {
            disabled: !selectedReason || is_submitting,
            style: {
              width: '100%', padding: '14px 0', borderRadius: '8px', border: 'none',
              background: (selectedReason && !is_submitting) ? '#DE350B' : '#DFE1E6',
              color: (selectedReason && !is_submitting) ? '#fff' : '#97A0AF',
              fontSize: '15px', fontWeight: '600',
              cursor: (selectedReason && !is_submitting) ? 'pointer' : 'default',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px'
            },
            onclick: doSubmit
          }, is_submitting ? [Spinner(14), ' Submitting...'] : COPY.delivery.failure.submit)
        ]);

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
    TaskQueue: TaskQueue,
    MyTasks: MyTasks,
    TaskDetail: TaskDetail,
    PickupConfirm: PickupConfirm,
    DeliveryComplete: DeliveryComplete,
    DeliveryFailure: DeliveryFailure
  };
})();
