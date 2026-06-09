window.App = window.App || {};

window.App.ScreensNotifications = (function() {
  var COPY = window.App.COPY;
  var Data = window.App.Data;
  var Components = window.App.Components;
  var Layouts = window.App.Layouts;

  function relativeTime(isoString) {
    if (!isoString) return '';
    var now = new Date();
    var then = new Date(isoString);
    var diffMs = now - then;
    var diffMin = Math.floor(diffMs / 60000);
    var diffHr = Math.floor(diffMs / 3600000);
    var diffDay = Math.floor(diffMs / 86400000);
    if (diffMin < 1) return 'Just now';
    if (diffMin < 60) return diffMin + 'm ago';
    if (diffHr < 24) return diffHr + 'h ago';
    return diffDay + 'd ago';
  }

  function formatTimestamp(isoString) {
    if (!isoString) return '';
    var d = new Date(isoString);
    return d.toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function NotificationsInbox() {
    var notifications = [];
    var is_loading = true;
    var is_refreshing = false;
    var has_error = false;
    var error_msg = '';
    var unread_count = 0;
    var pullDist = 0;
    var ptrAttached = false;

    function loadNotifications(isRefresh) {
      if (isRefresh) {
        is_refreshing = true;
      } else {
        is_loading = true;
        has_error = false;
        error_msg = '';
      }
      Data.apiStub('GET /notifications/my').then(function(res) {
        if (res.status === 200) {
          notifications = res.data.notifications || [];
          unread_count = res.data.unread_count || 0;
        } else {
          has_error = true;
          error_msg = COPY.common.error.server;
        }
        is_loading = false;
        is_refreshing = false;
        pullDist = 0;
        if (typeof m !== 'undefined') m.redraw();
      }).catch(function() {
        has_error = true;
        error_msg = COPY.common.error.network;
        is_loading = false;
        is_refreshing = false;
        pullDist = 0;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    function markAsRead(notif) {
      if (notif.is_read) return;
      notif.is_read = true;
      if (typeof m !== 'undefined') m.redraw();
      Data.apiStub('POST /notifications/:id/read', { id: notif.id });
    }

    function navToDetail(notif) {
      markAsRead(notif);
      m.route.set('/notifications/' + notif.id);
    }

    function formatTypeLabel(type) {
      var labels = {
        'ORDER_STATUS_CHANGE': 'Order Update',
        'SYSTEM': 'System',
        'DELIVERY_UPDATE': 'Delivery',
        'PAYMENT': 'Payment'
      };
      return labels[type] || type || 'Notification';
    }

    function renderPullIndicator() {
      if (is_refreshing) {
        return m('div', {
          style: { textAlign: 'center', padding: '12px 0 4px', color: '#97A0AF', fontSize: '13px' }
        }, 'Refreshing\u2026');
      }
      if (pullDist > 0) {
        return m('div', {
          style: {
            textAlign: 'center', padding: '8px 0 0', color: '#97A0AF', fontSize: '13px',
            transform: 'translateY(' + Math.min(pullDist - 20, 40) + 'px)',
            transition: 'transform 0.05s'
          }
        }, pullDist >= 80 ? '\u2B06 Release to refresh' : '\u2B07 Pull to refresh');
      }
      return null;
    }

    function renderSkeletons() {
      return m(Components.SkeletonLoader, { count: 5, type: 'card', visible: true });
    }

    function renderError() {
      return m(Components.ErrorBanner, {
        message: error_msg,
        retryAction: function() { loadNotifications(false); },
        retryLabel: COPY.common.retry
      });
    }

    function renderEmpty() {
      return m(Components.EmptyState, {
        icon: '\uD83D\uDD14',
        title: COPY.notifications.empty,
        subtitle: 'You\'ll see updates about your orders and account here.'
      });
    }

    return {
      oninit: function() {
        loadNotifications(false);
      },
      view: function() {
        var header = [
          m('div', { class: 'hstack justify-between items-center' }, [
            m('div', { class: 'page-title', style: { margin: '0' } }, COPY.notifications.title),
            unread_count > 0 ? m('span', { class: 'status-badge blue', style: { fontSize: '12px' } }, unread_count + ' new') : null
          ]),
          is_loading ? null : renderPullIndicator()
        ].filter(Boolean);

        var bodyContent;
        if (is_loading && !is_refreshing) {
          bodyContent = renderSkeletons();
        } else if (has_error) {
          bodyContent = renderError();
        } else if (notifications.length === 0) {
          bodyContent = renderEmpty();
        } else {
          bodyContent = notifications.map(function(n) {
            return m('div', {
              key: n.id,
              class: 'card card-tap',
              style: {
                padding: '14px 16px',
                background: n.is_read ? '#fff' : '#F0F7FF'
              },
              onclick: function() { navToDetail(n); }
            }, [
              m('div', { class: 'hstack items-start', style: { gap: '10px' } }, [
                !n.is_read ? m('span', {
                  style: {
                    width: '8px', height: '8px', borderRadius: '50%', background: '#0052CC',
                    marginTop: '6px', flexShrink: '0'
                  }
                }) : m('span', { style: { width: '8px', flexShrink: '0' } }),
                m('div', { class: 'vstack gap-xs', style: { flex: 1, minWidth: '0' } }, [
                  m('div', { class: 'hstack justify-between items-start' }, [
                    m('span', {
                      style: {
                        fontSize: '14px', color: '#172B4D', lineHeight: '1.4',
                        fontWeight: n.is_read ? '400' : '600'
                      }
                    }, n.payload_summary),
                    m('span', { style: { flexShrink: '0', marginLeft: '8px', color: '#97A0AF' } }, '\u203A')
                  ]),
                  m('div', { class: 'hstack justify-between items-center', style: { marginTop: '4px' } }, [
                    m('span', { class: 'status-badge', style: { fontSize: '10px', padding: '2px 6px', background: '#F4F5F7', color: '#5E6C84' } }, formatTypeLabel(n.payload_type)),
                    m('span', { style: { fontSize: '12px', color: '#97A0AF' } }, relativeTime(n.created_at))
                  ])
                ])
              ])
            ]);
          });
        }

        return m(Layouts.DefaultMobileLayout, {
          header: header,
          body: m('div', {
            oncreate: function(vnode) {
              if (!ptrAttached) {
                var el = vnode.dom.closest('.scroll-view');
                if (el) {
                  ptrAttached = true;
                  var threshold = 80;
                  var pullStartY = 0;
                  el.addEventListener('touchstart', function(e) {
                    if (el.scrollTop <= 0) pullStartY = e.touches[0].clientY;
                  }, { passive: true });
                  el.addEventListener('touchmove', function(e) {
                    if (pullStartY === 0 || el.scrollTop > 0) return;
                    var dy = e.touches[0].clientY - pullStartY;
                    if (dy > 0) { pullDist = Math.min(dy * 0.4, 120); m.redraw(); }
                  }, { passive: true });
                  el.addEventListener('touchend', function() {
                    if (pullDist >= threshold && !is_loading && !is_refreshing) {
                      loadNotifications(true);
                    }
                    pullStartY = 0;
                    pullDist = 0;
                    m.redraw();
                  }, { passive: true });
                }
              }
            }
          }, bodyContent),
          footer: m(Layouts.TabShell)
        });
      }
    };
  }

  function NotificationDetail() {
    var notif = null;
    var is_loading = true;
    var has_error = false;
    var error_msg = '';

    function loadNotif() {
      var notifId = m.route.param('notif_id');
      is_loading = true;
      has_error = false;
      error_msg = '';
      Data.apiStub('GET /notifications/:id', { id: notifId }).then(function(res) {
        if (res.status === 200) {
          notif = res.data;
        } else if (res.status === 404) {
          has_error = true;
          error_msg = 'Notification not found.';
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

    function typeColor(type) {
      var m = { 'ORDER_STATUS_CHANGE': 'blue', 'SYSTEM': 'gray', 'DELIVERY_UPDATE': 'purple', 'PAYMENT': 'green' };
      return m[type] || 'gray';
    }

    function typeLabel(type) {
      var m = { 'ORDER_STATUS_CHANGE': 'Order Update', 'SYSTEM': 'System', 'DELIVERY_UPDATE': 'Delivery', 'PAYMENT': 'Payment' };
      return m[type] || type || 'Notification';
    }

    return {
      oninit: function() { loadNotif(); },
      view: function() {
        var header = m('div', { class: 'page-header' }, [
          m('button', { class: 'back-btn', onclick: function() { m.route.set('/notifications'); } }, '\u2190'),
          m('div', { class: 'page-title' }, 'Notification')
        ]);

        if (is_loading) {
          return m(Layouts.DefaultMobileLayout, {
            header: header,
            body: m(Components.SkeletonLoader, { count: 5, type: 'card', visible: true })
          });
        }

        if (has_error) {
          return m(Layouts.DefaultMobileLayout, {
            header: header,
            body: m(Components.ErrorBanner, {
              message: error_msg,
              retryAction: loadNotif,
              retryLabel: COPY.common.retry
            })
          });
        }

        if (!notif) {
          return m(Layouts.DefaultMobileLayout, {
            header: header,
            body: m(Components.EmptyState, { icon: '\u2754', title: 'Notification not found' })
          });
        }

        var body = m('div', { class: 'vstack gap-lg' }, [
          m('div', { class: 'card', style: { padding: '20px' } }, [
            m('div', { class: 'hstack justify-between items-center', style: { marginBottom: '16px' } }, [
              m(Components.StatusBadge, { status: notif.payload_type, label: typeLabel(notif.payload_type), color: typeColor(notif.payload_type) }),
              m(Components.StatusBadge, { status: notif.is_read ? 'ACTIVE' : 'PENDING', label: notif.is_read ? 'Read' : 'Unread' })
            ]),
            m('div', { style: { fontSize: '18px', fontWeight: '600', color: '#172B4D', lineHeight: '1.4', marginBottom: '16px' } }, notif.payload_summary),
            m('div', { class: 'divider', style: { margin: '0 0 16px 0' } }),
            m('div', {
              style: { fontSize: '14px', color: '#172B4D', lineHeight: '1.6', whiteSpace: 'pre-wrap' }
            }, notif.payload_body || ''),
            m('div', { style: { fontSize: '12px', color: '#97A0AF', marginTop: '16px' } },
              'Received ' + formatTimestamp(notif.created_at)
            )
          ])
        ]);

        return m(Layouts.DefaultMobileLayout, {
          header: header,
          body: body
        });
      }
    };
  }

  return {
    NotificationsInbox: NotificationsInbox,
    NotificationDetail: NotificationDetail
  };
})();
