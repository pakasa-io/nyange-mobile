window.App = window.App || {};

window.App.ScreensInventory = (function() {
  var COPY = window.App.COPY;
  var Data = window.App.Data;
  var State = window.App.State;
  var Components = window.App.Components;
  var Layouts = window.App.Layouts;

  function groupLots(lots) {
    var map = {};
    for (var i = 0; i < lots.length; i++) {
      var lot = lots[i];
      var vendorKey = lot.vendor_id;
      var sizeKey = lot.size_code;
      var condKey = lot.condition_state;

      if (!map[vendorKey]) {
        map[vendorKey] = {
          vendor_id: lot.vendor_id,
          vendor_name: lot.vendor_name,
          total_on_hand: 0,
          total_available: 0,
          sizes: {}
        };
      }
      if (!map[vendorKey].sizes[sizeKey]) {
        map[vendorKey].sizes[sizeKey] = {
          size_code: sizeKey,
          conditions: {}
        };
      }
      map[vendorKey].sizes[sizeKey].conditions[condKey] = lot;
      map[vendorKey].total_on_hand += lot.quantity_on_hand;
      map[vendorKey].total_available += lot.quantity_available;
    }

    var orderedVendors = [];
    for (var vk in map) {
      if (!map.hasOwnProperty(vk)) continue;
      var vendor = map[vk];
      var orderedSizes = [];
      for (var sk in vendor.sizes) {
        if (!vendor.sizes.hasOwnProperty(sk)) continue;
        orderedSizes.push(vendor.sizes[sk]);
      }
      orderedSizes.sort(function(a, b) { return a.size_code < b.size_code ? -1 : 1; });
      vendor._ordered_sizes = orderedSizes;
      orderedVendors.push(vendor);
    }
    orderedVendors.sort(function(a, b) { return a.vendor_name < b.vendor_name ? -1 : 1; });
    return orderedVendors;
  }

  // ─── StockLevels ──────────────────────────────────────────────────────

  function StockLevels() {
    var lots = [];
    var grouped_lots = [];
    var is_loading = true;
    var is_refreshing = false;
    var has_error = false;
    var error_msg = '';

    var pullStartY = 0;
    var pullDistance = 0;
    var ptrAttached = false;

    function setupPTR(scrollEl) {
      var threshold = 80;

      scrollEl.addEventListener('touchstart', function(e) {
        if (scrollEl.scrollTop <= 0) {
          pullStartY = e.touches[0].clientY;
        }
      }, { passive: true });

      scrollEl.addEventListener('touchmove', function(e) {
        if (pullStartY === 0 || scrollEl.scrollTop > 0) return;
        var dy = e.touches[0].clientY - pullStartY;
        if (dy > 0) {
          pullDistance = Math.min(dy * 0.4, 120);
          m.redraw();
        }
      }, { passive: true });

      scrollEl.addEventListener('touchend', function() {
        if (pullDistance >= threshold && !is_loading && !is_refreshing) {
          loadLots(true);
        }
        pullStartY = 0;
        pullDistance = 0;
        m.redraw();
      }, { passive: true });
    }

    function loadLots(isRefresh) {
      if (isRefresh) {
        is_refreshing = true;
      } else {
        is_loading = true;
        has_error = false;
        error_msg = '';
      }

      Data.apiStub('GET /outlets/:id/inventory/lots').then(function(res) {
        if (res.status === 200) {
          lots = res.data.lots || [];
          grouped_lots = groupLots(lots);
          has_error = false;
          error_msg = '';
        } else {
          has_error = true;
          error_msg = COPY.common.error.server;
        }
        is_loading = false;
        is_refreshing = false;
        m.redraw();
      });
    }

    function navToMovements() {
      m.route.set('/inventory/movements');
    }

    function navToAdjust(lot) {
      var params = {};
      if (lot) {
        params.size_category_id = lot.size_category_id;
        params.vendor_id = lot.vendor_id;
        params.condition_state = lot.condition_state;
      }
      m.route.set('/inventory/adjust', params);
    }

    function renderPullIndicator() {
      if (is_refreshing) {
        return m('div', {
          style: { textAlign: 'center', padding: '12px 0 4px', color: '#97A0AF', fontSize: '13px' }
        }, 'Refreshing\u2026');
      }
      if (pullDistance > 0) {
        return m('div', {
          style: {
            textAlign: 'center', padding: '8px 0 0', color: '#97A0AF', fontSize: '13px',
            transform: 'translateY(' + Math.min(pullDistance - 20, 40) + 'px)',
            transition: 'transform 0.05s'
          }
        }, pullDistance >= 80 ? '\u2B06 Release to refresh' : '\u2B07 Pull to refresh');
      }
      return null;
    }

    function renderSkeletons() {
      return m(Components.SkeletonLoader, { count: 5, type: 'card', visible: true });
    }

    function renderError() {
      return m(Components.ErrorBanner, {
        message: error_msg,
        retryAction: function() { loadLots(false); },
        retryLabel: COPY.common.retry
      });
    }

    function renderEmpty() {
      return m(Components.EmptyState, {
        icon: '\uD83D\uDCE6',
        title: COPY.inventory.empty,
        actionLabel: COPY.inventory.adjust,
        actionFn: function() { navToAdjust(null); }
      });
    }

    function renderHeaderActions() {
      return m('div', { class: 'hstack gap-sm', style: { marginTop: '8px', flexWrap: 'wrap' } }, [
        m('button', {
          style: {
            flex: '1 1 0', minWidth: '0', padding: '10px 12px', borderRadius: '8px',
            border: '1px solid #DFE1E6', background: '#fff', color: '#0052CC',
            fontSize: '13px', fontWeight: '600', cursor: 'pointer'
          },
          onclick: navToMovements
        }, '\uD83D\uDCCB View Movements'),
        m('button', {
          style: {
            flex: '1 1 0', minWidth: '0', padding: '10px 12px', borderRadius: '8px',
            border: '1px solid #0052CC', background: '#0052CC', color: '#fff',
            fontSize: '13px', fontWeight: '600', cursor: 'pointer'
          },
          onclick: function() { navToAdjust(null); }
        }, '+ Adjust Stock')
      ]);
    }

    function renderConditionBadge(condition) {
      var isFull = condition === 'FULL';
      return m('span', {
        class: isFull ? 'status-badge green' : 'status-badge gray',
        style: { display: 'inline-block', fontSize: '12px', fontWeight: '600' }
      }, isFull ? 'FULL' : 'EMPTY');
    }

    function renderLotCard(lot) {
      return m('div', {
        key: lot.lot_id,
        class: 'card',
        style: { padding: '14px 16px' }
      }, [
        m('div', { class: 'hstack justify-between items-center', style: { marginBottom: '10px' } }, [
          renderConditionBadge(lot.condition_state),
          m('button', {
            style: {
              padding: '6px 12px', borderRadius: '6px', border: '1px solid #0052CC',
              background: '#fff', color: '#0052CC', fontSize: '12px', fontWeight: '600', cursor: 'pointer'
            },
            onclick: function(e) {
              e.stopPropagation();
              navToAdjust(lot);
            }
          }, COPY.inventory.adjust)
        ]),
        m('div', { class: 'hstack gap-md', style: { fontSize: '14px' } }, [
          m('div', { style: { flex: 1, minWidth: '0' } }, [
            m('div', { style: { fontWeight: '600', color: '#172B4D' } }, lot.quantity_on_hand + ' ' + COPY.inventory.on_hand.toLowerCase()),
            m('div', { style: { color: '#5E6C84', fontSize: '12px' } }, 'on hand')
          ]),
          m('div', { style: { flex: 1, minWidth: '0' } }, [
            m('div', { style: { fontWeight: '600', color: '#172B4D' } }, lot.quantity_reserved + ' reserved'),
            m('div', { style: { color: '#5E6C84', fontSize: '12px' } }, 'reserved')
          ]),
          m('div', { style: { flex: 1, minWidth: '0' } }, [
            m('div', { style: { fontWeight: '600', color: lot.quantity_available > 0 ? '#006644' : '#172B4D' } }, lot.quantity_available + ' ' + COPY.inventory.available.toLowerCase()),
            m('div', { style: { color: '#5E6C84', fontSize: '12px' } }, 'available')
          ])
        ])
      ]);
    }

    function renderGroupedList() {
      var vendorSections = [];
      for (var vi = 0; vi < grouped_lots.length; vi++) {
        var vendor = grouped_lots[vi];
        var sizeSections = [];

        for (var si = 0; si < vendor._ordered_sizes.length; si++) {
          var sizeGroup = vendor._ordered_sizes[si];
          var condKeys = [];
          for (var ck in sizeGroup.conditions) {
            if (sizeGroup.conditions.hasOwnProperty(ck)) condKeys.push(ck);
          }
          condKeys.sort(function(a, b) { return a === 'FULL' ? -1 : 1; });

          var lotCards = [];
          for (var ci = 0; ci < condKeys.length; ci++) {
            lotCards.push(renderLotCard(sizeGroup.conditions[condKeys[ci]]));
          }

          sizeSections.push(m('div', { key: vendor.vendor_id + '_' + sizeGroup.size_code }, [
            m('div', {
              style: {
                fontSize: '13px', fontWeight: '600', color: '#5E6C84',
                padding: '8px 0 4px', textTransform: 'uppercase', letterSpacing: '0.5px'
              }
            }, sizeGroup.size_code),
            m('div', { class: 'vstack gap-sm' }, lotCards)
          ]));
        }

        vendorSections.push(m('div', { key: vendor.vendor_id, style: { marginBottom: '4px' } }, [
          m('div', {
            style: {
              padding: '12px 0 4px', borderBottom: '2px solid #DFE1E6', marginBottom: '4px'
            }
          }, [
            m('div', { style: { fontSize: '17px', fontWeight: '700', color: '#172B4D' } }, vendor.vendor_name),
            m('div', { style: { fontSize: '13px', color: '#5E6C84', marginTop: '2px' } },
              'On hand: ' + vendor.total_on_hand + ' / ' + COPY.inventory.available + ': ' + vendor.total_available
            )
          ]),
          m('div', null, sizeSections)
        ]));
      }
      return m('div', { class: 'vstack gap-md' }, vendorSections);
    }

    return {
      oninit: function() {
        loadLots(false);
      },
      view: function() {
        var headerChildren = [
          m('div', { class: 'page-header', style: { padding: '0', margin: '0' } }, [
            m('div', { class: 'page-title' }, COPY.inventory.title)
          ]),
          renderPullIndicator(),
          renderHeaderActions()
        ];

        var bodyContent;
        if (is_loading && !is_refreshing) {
          bodyContent = renderSkeletons();
        } else if (has_error) {
          bodyContent = renderError();
        } else if (grouped_lots.length === 0) {
          bodyContent = renderEmpty();
        } else {
          bodyContent = renderGroupedList();
        }

        return m(Layouts.DefaultMobileLayout, {
          header: headerChildren,
          body: m('div', {
            oncreate: function(vnode) {
              if (!ptrAttached) {
                var el = vnode.dom.closest('.scroll-view');
                if (el) { ptrAttached = true; setupPTR(el); }
              }
            }
          }, bodyContent)
        });
      }
    };
  }

  // ─── StockAdjustment ──────────────────────────────────────────────────

  var REASON_CODES = {
    OPENING_BALANCE: { label: 'Opening Balance', sign: 'positive', default_delta: null },
    RESTOCK: { label: 'Restock', sign: 'positive', default_delta: null },
    DAMAGE_LOSS: { label: 'Damage / Loss', sign: 'negative', default_delta: null },
    FOUND: { label: 'Found', sign: 'positive', default_delta: null },
    CORRECTION: { label: 'Correction', sign: 'either', default_delta: null }
  };

  function StockAdjustment() {
    var size_category_id = null;
    var vendor_id = null;
    var condition_state = 'FULL';
    var quantity_delta = null;
    var reason_code = null;
    var reason_note = '';

    var available_sizes = [];
    var available_vendors = [];
    var current_on_hand = null;
    var is_loading = true;
    var is_submitting = false;
    var is_lookup_pending = false;
    var error_msg = '';
    var toast_msg = '';
    var toast_timer = null;

    function showToast(msg) {
      toast_msg = msg;
      if (toast_timer) clearTimeout(toast_timer);
      toast_timer = setTimeout(function() {
        toast_msg = '';
        m.redraw();
      }, 2500);
      m.redraw();
    }

    function current_on_hand_display() {
      if (current_on_hand === null || current_on_hand === undefined) return null;
      return COPY.inventory.adjust.current_stock.replace('{on_hand}', current_on_hand);
    }

    function would_be_negative() {
      if (current_on_hand === null || current_on_hand === undefined) return false;
      if (quantity_delta === null || quantity_delta === '' || isNaN(Number(quantity_delta))) return false;
      return (current_on_hand + Number(quantity_delta)) < 0;
    }

    function adj_is_positive() {
      if (quantity_delta === null || quantity_delta === '' || isNaN(Number(quantity_delta))) return null;
      return Number(quantity_delta) > 0;
    }

    function sign_hint_text() {
      if (!reason_code) return null;
      var rc = REASON_CODES[reason_code];
      if (!rc || rc.sign === 'either') return null;
      var signWord = rc.sign === 'positive' ? 'positive' : 'negative';
      return COPY.inventory.adjust.sign_hint.replace('{sign}', signWord);
    }

    function form_valid() {
      if (!size_category_id || !vendor_id) return false;
      if (condition_state !== 'FULL' && condition_state !== 'EMPTY') return false;
      if (quantity_delta === null || quantity_delta === '' || isNaN(Number(quantity_delta))) return false;
      if (Number(quantity_delta) === 0) return false;
      if (!reason_code) return false;

      var rc = REASON_CODES[reason_code];
      if (rc) {
        var d = Number(quantity_delta);
        if (rc.sign === 'positive' && d <= 0) return false;
        if (rc.sign === 'negative' && d >= 0) return false;
      }

      if (would_be_negative()) return false;
      return true;
    }

    function loadOptions() {
      Promise.all([
        Data.apiStub('GET /catalog/sizes'),
        Data.apiStub('GET /catalog/vendors')
      ]).then(function(results) {
        var sizesRes = results[0];
        var vendorsRes = results[1];

        if (sizesRes.status === 200) {
          available_sizes = sizesRes.data || [];
        }
        if (vendorsRes.status === 200) {
          available_vendors = (vendorsRes.data || []).filter(function(v) {
            return v.vendor_status === 'ACTIVE';
          });
        }

        is_loading = false;
        m.redraw();
      }).catch(function() {
        error_msg = COPY.common.error.network;
        is_loading = false;
        m.redraw();
      });
    }

    function applyPrefill(params) {
      if (params.size_category_id) {
        size_category_id = params.size_category_id;
      }
      if (params.vendor_id) {
        vendor_id = params.vendor_id;
      }
      if (params.condition_state) {
        condition_state = params.condition_state;
      }
    }

    function lookupStock() {
      if (!size_category_id || !vendor_id) {
        current_on_hand = null;
        m.redraw();
        return;
      }

      is_lookup_pending = true;
      m.redraw();

      Data.apiStub('GET /outlets/:id/inventory/lots').then(function(res) {
        if (res.status === 200) {
          var lots = res.data.lots || [];
          var match = null;
          for (var i = 0; i < lots.length; i++) {
            var lot = lots[i];
            if (lot.vendor_id === vendor_id && lot.size_code && lot.condition_state === condition_state) {
              var szMatch = false;
              for (var j = 0; j < available_sizes.length; j++) {
                if (available_sizes[j].size_category_id === size_category_id && available_sizes[j].size_code === lot.size_code) {
                  szMatch = true;
                  break;
                }
              }
              if (szMatch) {
                match = lot;
                break;
              }
            }
          }
          current_on_hand = match ? match.quantity_on_hand : 0;
        } else {
          current_on_hand = null;
        }
        is_lookup_pending = false;
        m.redraw();
      });
    }

    function onSizeChange(v) {
      size_category_id = v || null;
      error_msg = '';
      lookupStock();
    }

    function onVendorChange(v) {
      vendor_id = v || null;
      error_msg = '';
      lookupStock();
    }

    function onConditionToggle(state) {
      condition_state = state;
      error_msg = '';
      lookupStock();
    }

    function onSubmit() {
      if (!form_valid() || is_submitting) return;

      is_submitting = true;
      error_msg = '';

      var sizeLabel = 'Unknown';
      for (var i = 0; i < available_sizes.length; i++) {
        if (available_sizes[i].size_category_id === size_category_id) {
          sizeLabel = available_sizes[i].size_code;
          break;
        }
      }

      var payload = {
        size_category_id: size_category_id,
        vendor_id: vendor_id,
        condition_state: condition_state,
        quantity_delta: Number(quantity_delta),
        reason_code: reason_code,
        reason_note: reason_note || null
      };

      Data.apiStub('POST /outlets/:id/inventory/adjust', payload).then(function(res) {
        if (res.status === 201) {
          showToast(COPY.inventory.adjust.success);
          setTimeout(function() {
            m.route.set('/inventory');
          }, 800);
        } else {
          error_msg = COPY.common.error.server;
          is_submitting = false;
          m.redraw();
        }
      }).catch(function() {
        error_msg = COPY.common.error.network;
        is_submitting = false;
        m.redraw();
      });
    }

    function renderConditionToggle() {
      return m('div', { class: 'hstack', style: { gap: '8px' } }, [
        m('button', {
          style: {
            flex: 1, padding: '12px 16px', borderRadius: '8px',
            border: condition_state === 'FULL' ? '2px solid #0052CC' : '2px solid #DFE1E6',
            background: condition_state === 'FULL' ? '#DEEBFF' : '#fff',
            color: condition_state === 'FULL' ? '#0052CC' : '#5E6C84',
            fontSize: '14px', fontWeight: '600', cursor: 'pointer'
          },
          onclick: function() { onConditionToggle('FULL'); }
        }, '\u25CF ' + COPY.inventory.adjust.condition_full),
        m('button', {
          style: {
            flex: 1, padding: '12px 16px', borderRadius: '8px',
            border: condition_state === 'EMPTY' ? '2px solid #0052CC' : '2px solid #DFE1E6',
            background: condition_state === 'EMPTY' ? '#DEEBFF' : '#fff',
            color: condition_state === 'EMPTY' ? '#0052CC' : '#5E6C84',
            fontSize: '14px', fontWeight: '600', cursor: 'pointer'
          },
          onclick: function() { onConditionToggle('EMPTY'); }
        }, '\u25CB ' + COPY.inventory.adjust.condition_empty)
      ]);
    }

    function renderStockFeedback() {
      if (size_category_id && vendor_id) {
        var stockStr = current_on_hand_display();
        var lookupText = is_lookup_pending ? ' \u2026' : '';
        return m('div', {
          style: {
            padding: '12px 16px', borderRadius: '8px',
            background: current_on_hand !== null ? '#F0FFF4' : '#F4F5F7',
            color: '#006644', fontSize: '14px', fontWeight: '600'
          }
        }, stockStr || (COPY.inventory.adjust.current_stock.replace('{on_hand}', '\u2026')) + lookupText);
      }
      return null;
    }

    return {
      oninit: function(vnode) {
        applyPrefill(vnode.attrs);
        loadOptions();
      },
      view: function() {
        if (is_loading) {
          return m(Layouts.DefaultMobileLayout, {
            header: m('div', { class: 'page-header' }, [
              m('button', { class: 'back-btn', onclick: function() { history.back(); } }, '\u2190'),
              m('div', { class: 'page-title' }, COPY.inventory.adjust.title)
            ]),
            body: m(Components.SkeletonLoader, { count: 4, type: 'card', visible: true })
          });
        }

        var header = m('div', { class: 'page-header' }, [
          m('button', { class: 'back-btn', onclick: function() { history.back(); } }, '\u2190'),
          m('div', { class: 'page-title' }, COPY.inventory.adjust.title)
        ]);

        var errorBanner = error_msg ? m(Components.ErrorBanner, {
          message: error_msg,
          ondismiss: function() { error_msg = ''; }
        }) : null;

        var negativeWarning = would_be_negative() ? m('div', {
          class: 'warning-banner',
          style: { marginTop: '8px' }
        }, '\u26A0 ' + COPY.inventory.adjust.negative_warning) : null;

        var reasonWarning = sign_hint_text() ? m('div', {
          style: {
            padding: '10px 14px', borderRadius: '6px',
            background: '#FDF8E9', color: '#A66B00', fontSize: '13px', fontWeight: '500'
          }
        }, '\u2139 ' + sign_hint_text()) : null;

        var body = m('div', { class: 'vstack gap-lg' }, [
          errorBanner,

          m('div', { class: 'vstack gap-xs' }, [
            m('label', { style: { fontSize: '13px', fontWeight: '600', color: '#5E6C84' } }, COPY.inventory.adjust.size),
            m('select', {
              class: 'form-select',
              style: { width: '100%', fontSize: '14px', padding: '12px 14px' },
              value: size_category_id || '',
              onchange: function(e) { onSizeChange(e.target.value || null); }
            }, [
              m('option', { value: '' }, '-- Select size --'),
              available_sizes.map(function(s) {
                return m('option', { value: s.size_category_id }, s.size_code + ' (' + s.size_weight_kg + ' KG)');
              })
            ])
          ]),

          m('div', { class: 'vstack gap-xs' }, [
            m('label', { style: { fontSize: '13px', fontWeight: '600', color: '#5E6C84' } }, COPY.inventory.adjust.vendor),
            m('select', {
              class: 'form-select',
              style: { width: '100%', fontSize: '14px', padding: '12px 14px' },
              value: vendor_id || '',
              onchange: function(e) { onVendorChange(e.target.value || null); }
            }, [
              m('option', { value: '' }, '-- Select vendor --'),
              available_vendors.map(function(v) {
                return m('option', { value: v.vendor_id }, v.vendor_name);
              })
            ])
          ]),

          m('div', { class: 'vstack gap-xs' }, [
            m('label', { style: { fontSize: '13px', fontWeight: '600', color: '#5E6C84' } }, COPY.inventory.adjust.condition),
            renderConditionToggle()
          ]),

          renderStockFeedback(),

          m('div', { class: 'vstack gap-xs' }, [
            m('label', { style: { fontSize: '13px', fontWeight: '600', color: '#5E6C84' } }, COPY.inventory.adjust.delta),
            m('input', {
              type: 'number',
              class: 'form-input',
              placeholder: '0',
              value: quantity_delta !== null ? String(quantity_delta) : '',
              oninput: function(e) {
                var raw = e.target.value;
                quantity_delta = raw === '' || raw === '-' ? null : raw;
                error_msg = '';
              },
              style: {
                width: '100%', padding: '12px 14px', borderRadius: '8px',
                border: would_be_negative() ? '2px solid #DE350B' : '1px solid #DFE1E6',
                fontSize: '16px', outline: 'none',
                background: would_be_negative() ? '#FFF8F7' : '#fff'
              }
            }),
            reasonWarning
          ]),

          m('div', { class: 'vstack gap-xs' }, [
            m('label', { style: { fontSize: '13px', fontWeight: '600', color: '#5E6C84' } }, COPY.inventory.adjust.reason),
            m('select', {
              class: 'form-select',
              style: { width: '100%', fontSize: '14px', padding: '12px 14px' },
              value: reason_code || '',
              onchange: function(e) {
                reason_code = e.target.value || null;
                error_msg = '';
              }
            }, [
              m('option', { value: '' }, '-- Select reason --'),
              Object.keys(REASON_CODES).map(function(k) {
                var signHint = REASON_CODES[k].sign === 'positive' ? ' (+)' :
                               REASON_CODES[k].sign === 'negative' ? ' (\u2212)' : ' (+/\u2212)';
                return m('option', { value: k }, REASON_CODES[k].label + signHint);
              })
            ])
          ]),

          m('div', { class: 'vstack gap-xs' }, [
            m('label', { style: { fontSize: '13px', fontWeight: '600', color: '#5E6C84' } }, COPY.inventory.adjust.note),
            m('textarea', {
              class: 'form-input',
              placeholder: 'Optional note\u2026',
              value: reason_note,
              oninput: function(e) { reason_note = e.target.value; },
              style: {
                width: '100%', padding: '12px 14px', borderRadius: '8px', border: '1px solid #DFE1E6',
                fontSize: '14px', outline: 'none', resize: 'vertical', minHeight: '80px',
                fontFamily: 'inherit'
              }
            })
          ]),

          negativeWarning
        ]);

        var footer = m('div', null, [
          m('button', {
            disabled: !form_valid() || is_submitting,
            style: {
              width: '100%', padding: '14px 20px', borderRadius: '8px', border: 'none',
              fontSize: '15px', fontWeight: '600',
              cursor: (form_valid() && !is_submitting) ? 'pointer' : 'default',
              background: (form_valid() && !is_submitting) ? '#0052CC' : '#DFE1E6',
              color: (form_valid() && !is_submitting) ? '#fff' : '#97A0AF',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px'
            },
            onclick: onSubmit
          }, is_submitting ? 'Saving\u2026' : COPY.inventory.adjust.submit)
        ]);

        var overlay = toast_msg ? m('div', { class: 'toast' }, toast_msg) : null;

        return m(Layouts.DefaultMobileLayout, {
          header: header,
          body: body,
          footer: footer,
          overlay: overlay
        });
      }
    };
  }

  // ─── MovementHistory ──────────────────────────────────────────────────

  function MovementHistory() {
    var movements = [];
    var is_loading = true;
    var is_refreshing = false;
    var is_loading_next = false;
    var has_error = false;
    var error_msg = '';
    var next_cursor = null;
    var has_next_page = false;

    var pullStartY = 0;
    var pullDistance = 0;
    var ptrAttached = false;

    function setupPTR(scrollEl) {
      var threshold = 80;

      scrollEl.addEventListener('touchstart', function(e) {
        if (scrollEl.scrollTop <= 0) {
          pullStartY = e.touches[0].clientY;
        }
      }, { passive: true });

      scrollEl.addEventListener('touchmove', function(e) {
        if (pullStartY === 0 || scrollEl.scrollTop > 0) return;
        var dy = e.touches[0].clientY - pullStartY;
        if (dy > 0) {
          pullDistance = Math.min(dy * 0.4, 120);
          m.redraw();
        }
      }, { passive: true });

      scrollEl.addEventListener('touchend', function() {
        if (pullDistance >= threshold && !is_loading && !is_refreshing) {
          loadMovements(true);
        }
        pullStartY = 0;
        pullDistance = 0;
        m.redraw();
      }, { passive: true });
    }

    function loadMovements(isRefresh) {
      if (isRefresh) {
        is_refreshing = true;
      } else {
        is_loading = true;
        has_error = false;
        error_msg = '';
        next_cursor = null;
        has_next_page = false;
      }

      Data.apiStub('GET /outlets/:id/inventory/movements').then(function(res) {
        if (res.status === 200) {
          movements = res.data.movements || [];
          next_cursor = res.data.next_cursor;
          has_next_page = res.data.has_next_page;
          has_error = false;
          error_msg = '';
        } else {
          has_error = true;
          error_msg = COPY.common.error.server;
        }
        is_loading = false;
        is_refreshing = false;
        m.redraw();
      });
    }

    function loadNextPage() {
      if (is_loading_next || !has_next_page || !next_cursor) return;
      is_loading_next = true;
      m.redraw();

      Data.apiStub('GET /outlets/:id/inventory/movements', { cursor: next_cursor }).then(function(res) {
        if (res.status === 200) {
          var more = res.data.movements || [];
          for (var i = 0; i < more.length; i++) {
            movements.push(more[i]);
          }
          next_cursor = res.data.next_cursor;
          has_next_page = res.data.has_next_page;
        }
        is_loading_next = false;
        m.redraw();
      });
    }

    function setupInfiniteScroll(scrollEl) {
      scrollEl.addEventListener('scroll', function() {
        if (scrollEl.scrollTop + scrollEl.clientHeight >= scrollEl.scrollHeight - 200) {
          if (!is_loading_next && has_next_page) {
            loadNextPage();
          }
        }
      }, { passive: true });
    }

    function formatTimestamp(ts) {
      if (!ts) return '';
      var d = new Date(ts);
      var months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
      var dd = d.getDate();
      var mm = months[d.getMonth()];
      var hh = d.getHours();
      var min = d.getMinutes();
      var ampm = hh >= 12 ? 'PM' : 'AM';
      hh = hh % 12 || 12;
      min = min < 10 ? '0' + min : min;
      return mm + ' ' + dd + ', ' + hh + ':' + min + ' ' + ampm;
    }

    function renderPullIndicator() {
      if (is_refreshing) {
        return m('div', {
          style: { textAlign: 'center', padding: '12px 0 4px', color: '#97A0AF', fontSize: '13px' }
        }, 'Refreshing\u2026');
      }
      if (pullDistance > 0) {
        return m('div', {
          style: {
            textAlign: 'center', padding: '8px 0 0', color: '#97A0AF', fontSize: '13px',
            transform: 'translateY(' + Math.min(pullDistance - 20, 40) + 'px)',
            transition: 'transform 0.05s'
          }
        }, pullDistance >= 80 ? '\u2B06 Release to refresh' : '\u2B07 Pull to refresh');
      }
      return null;
    }

    function renderSkeletons() {
      return m(Components.SkeletonLoader, { count: 5, type: 'card', visible: true });
    }

    function renderError() {
      return m(Components.ErrorBanner, {
        message: error_msg,
        retryAction: function() { loadMovements(false); },
        retryLabel: COPY.common.retry
      });
    }

    function renderEmpty() {
      return m(Components.EmptyState, {
        icon: '\uD83D\uDCCB',
        title: COPY.inventory.movements.empty
      });
    }

    function renderMovementCard(mov) {
      var delta = mov.quantity_delta || 0;
      var isPositive = delta >= 0;
      var deltaSign = isPositive ? '+' : '';
      var deltaColor = isPositive ? '#006644' : '#DE350B';

      return m('div', {
        key: mov.entry_id,
        class: 'card',
        style: { padding: '14px 16px' }
      }, [
        m('div', { class: 'hstack justify-between items-start', style: { marginBottom: '8px' } }, [
          m('span', { class: 'status-badge blue', style: { fontSize: '12px' } },
            mov.movement_type_label || mov.movement_type),
          m('span', {
            style: {
              fontSize: '16px', fontWeight: '700', color: deltaColor,
              whiteSpace: 'nowrap', fontFamily: 'monospace'
            }
          }, deltaSign + delta)
        ]),
        m('div', {
          style: { fontSize: '14px', color: '#172B4D', fontWeight: '500', marginBottom: '4px' }
        }, (mov.vendor_name || '') + ' ' + (mov.size_code || '') + ' ' + (mov.condition_state || '')),
        m('div', { class: 'hstack justify-between', style: { fontSize: '12px', color: '#97A0AF' } }, [
          m('span', null, formatTimestamp(mov.timestamp)),
          m('span', null, mov.actor_user_name || '')
        ])
      ]);
    }

    function renderLoadMore() {
      if (!has_next_page) return null;
      return m('div', {
        style: {
          textAlign: 'center', padding: '16px 0', color: '#97A0AF',
          fontSize: '13px', cursor: is_loading_next ? 'default' : 'pointer'
        },
        onclick: function() { if (!is_loading_next) loadNextPage(); }
      }, is_loading_next ? 'Loading more\u2026' : 'Load more');
    }

    return {
      oninit: function() {
        loadMovements(false);
      },
      view: function() {
        var headerChildren = [
          m('div', { class: 'page-header', style: { padding: '0', margin: '0' } }, [
            m('div', { class: 'page-title' }, COPY.inventory.movements.title)
          ]),
          !is_loading && !is_refreshing ? m('div', {
            style: { fontSize: '13px', color: '#5E6C84', marginTop: '4px' }
          }, movements.length + ' entries') : null,
          renderPullIndicator()
        ];

        var bodyContent;
        if (is_loading && !is_refreshing) {
          bodyContent = renderSkeletons();
        } else if (has_error) {
          bodyContent = renderError();
        } else if (movements.length === 0) {
          bodyContent = renderEmpty();
        } else {
          bodyContent = [
            m('div', { class: 'vstack gap-sm' },
              movements.map(function(mov) { return renderMovementCard(mov); })
            ),
            renderLoadMore()
          ];
        }

        return m(Layouts.DefaultMobileLayout, {
          header: headerChildren,
          body: m('div', {
            oncreate: function(vnode) {
              if (!ptrAttached) {
                var el = vnode.dom.closest('.scroll-view');
                if (el) {
                  ptrAttached = true;
                  setupPTR(el);
                  setupInfiniteScroll(el);
                }
              }
            }
          }, bodyContent)
        });
      }
    };
  }

  return {
    StockLevels: StockLevels,
    StockAdjustment: StockAdjustment,
    MovementHistory: MovementHistory
  };
})();
