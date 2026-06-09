window.App = window.App || {};

window.App.ScreensSales = (function() {
  var COPY = window.App.COPY;
  var Data = window.App.Data;
  var State = window.App.State;
  var Components = window.App.Components;
  var Layouts = window.App.Layouts;

  function formatDateTime(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    return d.toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function createSaleLine() {
    return {
      product_id: null,
      product_name: '',
      vendor_name: '',
      vendor_id: '',
      size_code: '',
      size_weight_kg: 0,
      quantity: 1,
      unit_price_minor: 0,
      currency: 'KES',
      swap_vendor_id: null
    };
  }

  // ─── WalkInSale ────────────────────────────────────────────────────────

  function WalkInSale() {
    var sale_lines = [createSaleLine()];
    var available_products = [];
    var cash_received_minor = null;
    var is_loading = true;
    var is_submitting = false;
    var error_msg = '';

    function loadProducts() {
      is_loading = true;
      error_msg = '';
      Data.apiStub('GET /catalog/products', { status: 'ACTIVE' }).then(function(res) {
        if (res.status === 200) {
          available_products = res.data.products || [];
        } else {
          error_msg = COPY.common.error.server;
        }
        is_loading = false;
        m.redraw();
      }).catch(function() {
        error_msg = COPY.common.error.network;
        is_loading = false;
        m.redraw();
      });
    }

    function serverTotalMinor() {
      var total = 0;
      for (var i = 0; i < sale_lines.length; i++) {
        var line = sale_lines[i];
        if (line.product_id && line.unit_price_minor) {
          total += line.unit_price_minor * line.quantity;
        }
      }
      return total;
    }

    function totalDisplay() {
      return Data.formatMoney(serverTotalMinor(), 'KES');
    }

    function cashMatchesTotal() {
      if (cash_received_minor === null) return false;
      return cash_received_minor === serverTotalMinor();
    }

    function hasLines() {
      for (var i = 0; i < sale_lines.length; i++) {
        if (sale_lines[i].product_id) return true;
      }
      return false;
    }

    function allSwapsComplete() {
      for (var i = 0; i < sale_lines.length; i++) {
        if (sale_lines[i].product_id && !sale_lines[i].swap_vendor_id) return false;
      }
      return true;
    }

    function isFormValid() {
      if (!hasLines()) return false;
      for (var i = 0; i < sale_lines.length; i++) {
        if (!sale_lines[i].product_id) return false;
      }
      if (!cashMatchesTotal()) return false;
      return true;
    }

    function getUniqueVendors() {
      var seen = {};
      var result = [];
      for (var i = 0; i < available_products.length; i++) {
        var p = available_products[i];
        if (!seen[p.vendor_id]) {
          seen[p.vendor_id] = true;
          result.push({ vendor_id: p.vendor_id, vendor_name: p.vendor_name });
        }
      }
      return result;
    }

    function getSwapSummary() {
      var summary = {};
      for (var i = 0; i < sale_lines.length; i++) {
        var line = sale_lines[i];
        if (line.swap_vendor_id) {
          if (!summary[line.swap_vendor_id]) {
            var vname = line.swap_vendor_id;
            for (var j = 0; j < available_products.length; j++) {
              if (available_products[j].vendor_id === line.swap_vendor_id) {
                vname = available_products[j].vendor_name;
                break;
              }
            }
            summary[line.swap_vendor_id] = { vendor_name: vname, quantity: 0 };
          }
          summary[line.swap_vendor_id].quantity += line.quantity;
        }
      }
      return summary;
    }

    function onAddLine() {
      sale_lines.push(createSaleLine());
    }

    function onRemoveLine(idx) {
      if (sale_lines.length > 1) {
        sale_lines.splice(idx, 1);
      }
    }

    function onProductSelect(idx, productId) {
      if (!productId) {
        sale_lines[idx] = createSaleLine();
        return;
      }
      var product = null;
      for (var i = 0; i < available_products.length; i++) {
        if (available_products[i].product_id === productId) {
          product = available_products[i];
          break;
        }
      }
      if (!product) return;
      sale_lines[idx].product_id = product.product_id;
      sale_lines[idx].product_name = product.product_name;
      sale_lines[idx].vendor_name = product.vendor_name;
      sale_lines[idx].vendor_id = product.vendor_id;
      sale_lines[idx].size_code = product.size_code;
      sale_lines[idx].size_weight_kg = product.size_weight_kg;
      sale_lines[idx].quantity = 1;
      sale_lines[idx].unit_price_minor = product.active_price_minor;
      sale_lines[idx].currency = product.currency;
    }

    function onSubmit() {
      if (!isFormValid() || is_submitting) return;
      is_submitting = true;

      var lines = [];
      for (var i = 0; i < sale_lines.length; i++) {
        var line = sale_lines[i];
        var entry = {
          product_id: line.product_id,
          quantity: line.quantity,
          unit_price_minor: line.unit_price_minor,
          returned_vendor_id: line.swap_vendor_id || null
        };
        lines.push(entry);
      }

      var payload = {
        sale_lines: lines,
        cash_received_minor: cash_received_minor,
        sale_total_minor: serverTotalMinor()
      };

      Data.apiStub('POST /outlets/:id/walk-in-sales', payload).then(function(res) {
        is_submitting = false;
        if (res.status >= 400 || !res.data) {
          error_msg = 'Failed to record sale. Please try again.';
          m.redraw();
          return;
        }
        m.route.set('/sales/' + res.data.sale_id + '/confirmed', {
          sale_no: res.data.sale_no,
          total_minor: serverTotalMinor(),
          created_at: res.data.created_at
        });
      }).catch(function() {
        is_submitting = false;
        error_msg = COPY.common.error.generic;
        m.redraw();
      });
    }

    return {
      oninit: function() { loadProducts(); },
      view: function() {
        var header = m('div', { class: 'vstack gap-xs' }, [
          m('div', { class: 'page-header' }, [
            m('button', { class: 'back-btn', onclick: function() { history.back(); } }, '\u2190'),
            m('div', { class: 'page-title' }, COPY.sale.title)
          ])
        ]);

        var bodyContent = [];

        if (error_msg) {
          bodyContent.push(m(Components.ErrorBanner, {
            message: error_msg,
            ondismiss: function() { error_msg = ''; }
          }));
        }

        if (is_loading) {
          bodyContent.push(m(Components.SkeletonLoader, { count: 3, type: 'card', visible: true }));
        } else {
          // Sale lines
          var lineCards = [];
          for (var i = 0; i < sale_lines.length; i++) {
            (function(idx) {
              var line = sale_lines[idx];
              var lineTotal = line.product_id && line.unit_price_minor ? line.unit_price_minor * line.quantity : 0;
              var lineTotalDisplay = Data.formatMoney(lineTotal, 'KES');
              var vendors = getUniqueVendors();

              lineCards.push(m('div', { key: 'line_' + idx, class: 'card pad-md vstack gap-md' }, [
                // Header
                m('div', { class: 'hstack justify-between items-center' }, [
                  m('span', { class: 'font-bold', style: { fontSize: '14px', color: '#5E6C84' } }, 'Line ' + (idx + 1)),
                  sale_lines.length > 1 ? m('button', {
                    style: {
                      background: 'none', border: 'none', cursor: 'pointer',
                      color: '#DE350B', fontSize: '13px', padding: '4px 8px', fontWeight: '500'
                    },
                    onclick: function() { onRemoveLine(idx); }
                  }, 'Remove') : null
                ]),

                // Product select
                m('div', { class: 'vstack gap-xs' }, [
                  m('label', { class: 'text-sm font-bold', style: { color: 'var(--text)' } }, COPY.sale.product_select),
                  m('select', {
                    class: 'form-select',
                    style: { width: '100%', padding: '10px 12px', fontSize: '14px' },
                    value: line.product_id || '',
                    onchange: function(e) { onProductSelect(idx, e.target.value); }
                  }, [
                    m('option', { value: '' }, COPY.sale.product_select),
                    available_products.map(function(p) {
                      return m('option', { value: p.product_id }, p.product_name + ' - ' + p.vendor_name + ' (' + p.size_code + ')');
                    })
                  ])
                ]),

                // Quantity stepper + line total
                m('div', { class: 'hstack justify-between items-center' }, [
                  m('div', { class: 'stepper' }, [
                    m('button', {
                      class: 'stepper-btn',
                      disabled: line.quantity <= 1 || !line.product_id,
                      onclick: function() {
                        if (line.quantity > 1) { line.quantity--; }
                      }
                    }, '\u2212'),
                    m('span', { class: 'stepper-value' }, '' + line.quantity),
                    m('button', {
                      class: 'stepper-btn',
                      disabled: line.quantity >= 999 || !line.product_id,
                      onclick: function() {
                        if (line.quantity < 999) { line.quantity++; }
                      }
                    }, '+')
                  ]),
                  m('div', { class: 'text-end' }, [
                    m('div', { class: 'text-sm text-muted' },
                      line.product_id ? Data.formatMoney(line.unit_price_minor, line.currency) + ' each' : ''),
                    m('div', {
                      class: 'font-bold text-primary',
                      style: { fontSize: '16px' }
                    }, line.product_id ? lineTotalDisplay : '')
                  ])
                ]),

                // Swap vendor select
                m('div', { class: 'vstack gap-xs' }, [
                  m('div', { class: 'hstack gap-sm items-center' }, [
                    m('span', { style: { fontSize: '16px' } }, '\u267B'),
                    m('label', { class: 'text-sm font-bold', style: { color: 'var(--text)' } }, 'Returned Brand')
                  ]),
                  m('select', {
                    class: 'form-select',
                    style: { width: '100%', padding: '10px 12px', fontSize: '14px' },
                    value: line.swap_vendor_id || '',
                    onchange: function(e) { line.swap_vendor_id = e.target.value || null; }
                  }, [
                    m('option', { value: '' }, 'Select returned brand\u2026'),
                    vendors.map(function(v) {
                      return m('option', { value: v.vendor_id }, v.vendor_name);
                    })
                  ]),
                  line.swap_vendor_id ? m('span', { class: 'text-sm text-secondary' }, '\u00d7' + line.quantity) : null
                ])
              ]));
            })(i);
          }
          bodyContent.push(m('div', { class: 'vstack gap-md' }, lineCards));

          // Add Product button
          bodyContent.push(m('button', {
            onclick: onAddLine,
            style: {
              width: '100%', padding: '12px 20px', borderRadius: '8px',
              border: '1px dashed #0052CC', background: '#F4F6FC',
              color: '#0052CC', fontSize: '14px', fontWeight: '600', cursor: 'pointer'
            }
          }, '+ Add Product'));

          // Swap summary section
          if (hasLines()) {
            var summary = getSwapSummary();
            var summaryKeys = Object.keys(summary);
            if (summaryKeys.length > 0) {
              bodyContent.push(m('div', { class: 'card pad-md vstack gap-sm' }, [
                m('div', { class: 'text-sm font-bold', style: { color: '#5E6C84' } }, COPY.sale.swap_title),
                summaryKeys.map(function(vid) {
                  return m('div', { key: 'sw_' + vid, class: 'hstack justify-between items-center' }, [
                    m('span', { class: 'text-sm' }, summary[vid].vendor_name),
                    m('span', { class: 'text-sm font-bold' }, summary[vid].quantity + ' empty')
                  ]);
                }),
                allSwapsComplete() ? null : m('div', { class: 'text-xs text-muted', style: { marginTop: '4px' } },
                  'Some lines are missing returned brand selections')
              ]));
            }
          }

          // Cash section
          bodyContent.push(m('div', { class: 'card pad-md vstack gap-sm' }, [
            m('div', { class: 'hstack gap-sm items-center', style: { marginBottom: '4px' } }, [
              m('span', { style: { fontSize: '18px' } }, '\uD83D\uDCB5'),
              m('span', { class: 'text-sm font-bold' }, COPY.sale.cash_received)
            ]),
            m('input', {
              class: 'form-input',
              type: 'number',
              placeholder: '0.00',
              style: { fontSize: '18px', fontWeight: '600', textAlign: 'center', padding: '12px' },
              value: cash_received_minor !== null ? (cash_received_minor / 100).toFixed(2) : '',
              oninput: function(e) {
                var major = parseFloat(e.target.value);
                if (isNaN(major) || major < 0) {
                  cash_received_minor = null;
                } else {
                  cash_received_minor = Math.round(major * 100);
                }
              }
            }),
            serverTotalMinor() > 0 && cash_received_minor !== null && !cashMatchesTotal()
              ? m('div', { class: 'text-sm text-danger', style: { textAlign: 'center', fontWeight: '500' } },
                  COPY.sale.cash_must_match + ' (total: ' + totalDisplay() + ')')
              : null
          ]));

          // Total section
          if (serverTotalMinor() > 0) {
            bodyContent.push(m('div', {
              class: 'card pad-md',
              style: { background: '#F4F6FC', border: '1px solid #DFE1E6' }
            }, [
              m('div', { class: 'hstack justify-between items-center' }, [
                m('span', { class: 'text-lg font-bold' }, 'Total'),
                m('span', { class: 'text-lg font-bold', style: { color: '#0052CC', fontSize: '22px' } }, totalDisplay())
              ])
            ]));
          }
        }

        // Footer
        var footer = m('div', { class: 'sticky-footer' }, [
          m(Components.PrimaryBtn, {
            label: is_submitting ? 'Recording\u2026' : COPY.sale.submit,
            enabled: isFormValid() && !is_submitting,
            loading: is_submitting,
            onclick: onSubmit
          })
        ]);

        return m(Layouts.DefaultMobileLayout, {
          header: header,
          body: bodyContent,
          footer: footer
        });
      }
    };
  }

  // ─── WalkInConfirmation ────────────────────────────────────────────────

  function WalkInConfirmation() {
    var sale_no = '';
    var total_minor = 0;
    var created_at = '';

    return {
      oninit: function(vnode) {
        sale_no = vnode.attrs.sale_no || '';
        total_minor = vnode.attrs.total_minor || 0;
        created_at = vnode.attrs.created_at || '';

        if (!sale_no) {
          var saleId = m.route.param('sale_id');
          sale_no = saleId || '';
          if (saleId) {
            created_at = new Date().toISOString();
          }
        }
      },
      view: function() {
        var body = m('div', { class: 'vstack gap-xl items-center', style: { padding: '48px 16px', textAlign: 'center' } }, [
          m('div', {
            style: {
              width: '80px', height: '80px', borderRadius: '50%',
              background: '#E3FCEF', display: 'flex', alignItems: 'center',
              justifyContent: 'center', margin: '0 auto'
            }
          }, [
            m('span', { style: { fontSize: '40px', color: '#006644' } }, '\u2713')
          ]),
          m('div', { class: 'text-xl font-bold' }, COPY.sale.confirmation.title),
          m('div', { class: 'text-md text-secondary' },
            sale_no ? COPY.sale.confirmation.message.replace('{sale_no}', sale_no) : 'Sale recorded successfully.'
          ),

          m('div', { class: 'card pad-lg vstack gap-sm', style: { width: '100%', textAlign: 'center' } }, [
            m('div', { class: 'hstack justify-between', style: { padding: '6px 0' } }, [
              m('span', { class: 'text-sm text-muted' }, 'Sale Number'),
              m('span', { class: 'text-sm font-bold' }, sale_no || '\u2026')
            ]),
            m('div', { class: 'divider', style: { margin: '0' } }),
            m('div', { class: 'hstack justify-between', style: { padding: '6px 0' } }, [
              m('span', { class: 'text-sm text-muted' }, 'Total Amount'),
              m('span', { class: 'font-bold text-primary' }, Data.formatMoney(total_minor, 'KES'))
            ]),
            m('div', { class: 'divider', style: { margin: '0' } }),
            m('div', { class: 'hstack justify-between', style: { padding: '6px 0' } }, [
              m('span', { class: 'text-sm text-muted' }, 'Recorded'),
              m('span', { class: 'text-sm text-secondary' }, formatDateTime(created_at))
            ])
          ]),

          m('div', { class: 'vstack gap-md', style: { width: '100%' } }, [
            m(Components.PrimaryBtn, {
              label: COPY.sale.new,
              enabled: true,
              loading: false,
              onclick: function() { m.route.set('/sales/walk-in'); }
            }),
            m('button', {
              onclick: function() { m.route.set('/inventory'); },
              style: {
                width: '100%', padding: '14px 20px', borderRadius: '8px',
                border: '1px solid #0052CC', background: '#fff',
                color: '#0052CC', fontSize: '15px', fontWeight: '600', cursor: 'pointer'
              }
            }, 'View Inventory')
          ])
        ]);

        return m(Layouts.DefaultMobileLayout, { body: body });
      }
    };
  }

  // ─── WalkInHistory ─────────────────────────────────────────────────────

  function WalkInHistory() {
    var sales = [];
    var is_loading = true;
    var is_refreshing = false;
    var has_error = false;
    var error_msg = '';

    function loadSales() {
      has_error = false;
      error_msg = '';
      Data.apiStub('GET /outlets/:id/walk-in-sales').then(function(res) {
        if (res.status >= 400 || !res.data) {
          has_error = true;
          error_msg = COPY.common.error.generic;
        } else {
          sales = res.data.sales || [];
        }
        is_loading = false;
        m.redraw();
      }).catch(function() {
        has_error = true;
        error_msg = COPY.common.error.generic;
        is_loading = false;
        m.redraw();
      });
    }

    function onRefresh() {
      is_refreshing = true;
      Data.apiStub('GET /outlets/:id/walk-in-sales').then(function(res) {
        if (res.data) sales = res.data.sales || [];
        is_refreshing = false;
        m.redraw();
      }).catch(function() {
        is_refreshing = false;
        m.redraw();
      });
    }

    return {
      oninit: function() { loadSales(); },
      view: function() {
        var header = m('div', { class: 'vstack gap-md' }, [
          m('div', { class: 'hstack justify-between items-center' }, [
            m('div', { class: 'page-title' }, COPY.sale.history.title),
            m('div', { class: 'hstack gap-sm items-center' }, [
              is_loading ? null : m('span', { class: 'text-sm text-secondary' }, sales.length + ' sales'),
              m('button', {
                style: {
                  background: is_refreshing ? '#DFE1E6' : '#F4F5F7',
                  border: '1px solid #DFE1E6', borderRadius: '6px',
                  padding: '6px 12px', fontSize: '13px',
                  cursor: is_refreshing ? 'default' : 'pointer',
                  color: is_refreshing ? '#97A0AF' : 'var(--text)'
                },
                disabled: is_refreshing,
                onclick: onRefresh
              }, is_refreshing ? 'Refreshing...' : '\u21BB Refresh')
            ])
          ])
        ]);

        var body;
        if (is_loading) {
          body = m(Components.SkeletonLoader, { count: 5, type: 'card', visible: true });
        } else if (has_error) {
          body = m(Components.ErrorBanner, {
            message: error_msg,
            retryAction: loadSales,
            retryLabel: COPY.common.retry
          });
        } else if (sales.length === 0) {
          body = m(Components.EmptyState, {
            icon: '\uD83D\uDCCA',
            title: COPY.sale.history.empty,
            subtitle: '',
            actionLabel: COPY.sale.new,
            actionFn: function() { m.route.set('/sales/walk-in'); }
          });
        } else {
          body = sales.map(function(sale) {
            return m('div', {
              key: sale.sale_id,
              class: 'card card-tap pad-md vstack gap-sm',
              onclick: function() {
                m.route.set('/sales/' + sale.sale_id + '/confirmed', {
                  sale_no: sale.sale_no,
                  total_minor: sale.sale_total_minor,
                  created_at: sale.sale_created_at
                });
              }
            }, [
              m('div', { class: 'hstack justify-between items-center' }, [
                m('span', { class: 'text-lg font-bold' }, sale.sale_no),
                m('span', { class: 'font-bold text-primary', style: { fontSize: '16px' } },
                  Data.formatMoney(sale.sale_total_minor, sale.sale_currency))
              ]),
              m('div', { class: 'text-xs text-muted text-end' }, formatDateTime(sale.sale_created_at))
            ]);
          });
        }

        return m(Layouts.DefaultMobileLayout, { header: header, body: body });
      }
    };
  }

  return {
    WalkInSale: WalkInSale,
    WalkInConfirmation: WalkInConfirmation,
    WalkInHistory: WalkInHistory
  };
})();
