window.App = window.App || {};

window.App.ScreensOrders = (function() {
  var COPY = window.App.COPY;
  var Data = window.App.Data;
  var State = window.App.State;
  var Components = window.App.Components;
  var Layouts = window.App.Layouts;

  function formatDate(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    return d.toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function formatDateTime(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    return d.toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  // ─── Cart ──────────────────────────────────────────────────────────────

  function Cart() {
    var cartTotals = Data.CartStore.getTotals();
    var isLoaded = true;

    function recompute() {
      cartTotals = Data.CartStore.getTotals();
    }

    return {
      oninit: function() { recompute(); },
      view: function() {
        var totalDisplay = Data.formatMoney(cartTotals.total, 'KES');
        var cartEmpty = cartTotals.count === 0;

        var header = m('div', { class: 'vstack gap-xs' }, [
          m('div', { class: 'hstack justify-between items-center' }, [
            m('div', { class: 'page-title' }, COPY.cart.title),
            m('span', { class: 'text-sm text-secondary' }, COPY.cart.item_count.replace('{count}', cartTotals.count))
          ])
        ]);

        var body;
        if (cartEmpty) {
          body = m(Components.EmptyState, {
            icon: '\uD83D\uDED2',
            title: COPY.cart.empty,
            subtitle: '',
            actionLabel: 'Browse Products',
            actionFn: function() { m.route.set('/catalog'); }
          });
        } else {
          body = cartTotals.items.map(function(item, idx) {
            var itemTotal = Data.formatMoney(item.line_total_minor, item.currency);
            return m('div', {
              key: item.product_id,
              class: 'card pad-md vstack gap-sm'
            }, [
              m('div', { class: 'hstack justify-between items-start' }, [
                m('div', { class: 'vstack gap-xs', style: { flex: 1 } }, [
                  m('div', { class: 'text-md font-bold' }, item.product_name),
                  m('div', { class: 'hstack gap-xs', style: { flexWrap: 'wrap' } }, [
                    m('span', { class: 'status-badge gray' }, item.vendor_name),
                    m('span', { class: 'status-badge gray' }, item.size_code)
                  ])
                ]),
                m('button', {
                  style: {
                    background: 'none', border: 'none', cursor: 'pointer',
                    color: '#DE350B', fontSize: '13px', padding: '4px 8px', fontWeight: '500'
                  },
                  onclick: function() {
                    Data.CartStore.removeItem(item.product_id);
                    recompute();
                  }
                }, COPY.cart.remove)
              ]),
              m('div', { class: 'hstack justify-between items-center' }, [
                m('div', { class: 'stepper' }, [
                  m('button', {
                    class: 'stepper-btn',
                    disabled: item.quantity <= 1,
                    onclick: function() {
                      Data.CartStore.updateItem(item.product_id, item.quantity - 1);
                      recompute();
                    }
                  }, '\u2212'),
                  m('span', { class: 'stepper-value' }, item.quantity),
                  m('button', {
                    class: 'stepper-btn',
                    disabled: item.quantity >= 99,
                    onclick: function() {
                      Data.CartStore.updateItem(item.product_id, item.quantity + 1);
                      recompute();
                    }
                  }, '+')
                ]),
                m('div', { class: 'text-end' }, [
                  m('div', { class: 'text-sm text-muted' }, Data.formatMoney(item.unit_price_minor, item.currency) + ' each'),
                  m('div', { class: 'font-bold text-primary' }, itemTotal)
                ])
              ])
            ]);
          });
        }

        var footer = !cartEmpty ? m('div', { class: 'sticky-footer vstack gap-sm' }, [
          m('div', { class: 'hstack justify-between items-center' }, [
            m('span', { class: 'text-lg font-bold' }, COPY.cart.total),
            m('span', { class: 'text-lg font-bold text-primary' }, totalDisplay)
          ]),
          m(Components.PrimaryBtn, {
            label: 'Continue to Checkout',
            enabled: !cartEmpty,
            loading: false,
            onclick: function() { m.route.set('/checkout'); }
          })
        ]) : null;

        return m(Layouts.DefaultMobileLayout, { header: header, body: body, footer: footer });
      }
    };
  }

  // ─── Checkout ──────────────────────────────────────────────────────────

  function Checkout() {
    var fields = {
      recipient_name: '',
      recipient_phone: '',
      address_line1: '',
      address_line2: '',
      locality: '',
      city: '',
      region: '',
      country: 'KE',
      instructions: '',
      note: ''
    };
    var isPlacingOrder = false;
    var hasError = false;
    var errorMsg = '';
    var submitAttempted = false;
    var cartTotals;

    function loadCart() {
      cartTotals = Data.CartStore.getTotals();
      var user = State.getCurrentUser();
      if (user && user.phone && !fields.recipient_phone) {
        fields.recipient_phone = user.phone;
      }
    }

    function validate() {
      var errs = [];
      if (!fields.recipient_name.trim()) errs.push('Recipient name is required');
      if (!fields.recipient_phone.trim()) errs.push('Recipient phone is required');
      if (!fields.address_line1.trim()) errs.push('Address is required');
      if (!fields.locality.trim()) errs.push('Neighborhood / Area is required');
      if (!fields.city.trim()) errs.push('City is required');
      return errs;
    }

    function hasFieldError(fieldName) {
      if (!submitAttempted) return false;
      return !fields[fieldName].trim();
    }

    function required(fieldName) {
      return ['recipient_name', 'recipient_phone', 'address_line1', 'locality', 'city'].indexOf(fieldName) >= 0;
    }

    function onSubmit() {
      submitAttempted = true;
      hasError = false;
      errorMsg = '';

      var errs = validate();
      if (errs.length > 0) {
        errorMsg = errs[0];
        hasError = true;
        return;
      }

      if (cartTotals.count === 0) {
        errorMsg = COPY.checkout.error.not_sellable;
        hasError = true;
        return;
      }

      isPlacingOrder = true;
      Data.apiStub('POST /orders', {
        delivery_recipient_name: fields.recipient_name,
        delivery_recipient_phone: fields.recipient_phone,
        delivery_address_line1: fields.address_line1,
        delivery_address_line2: fields.address_line2,
        delivery_locality: fields.locality,
        delivery_city: fields.city,
        delivery_region: fields.region,
        delivery_country: fields.country,
        delivery_instructions: fields.instructions,
        customer_note: fields.note,
        items: cartTotals.items.map(function(it) { return { product_id: it.product_id, quantity: it.quantity }; }),
        payment_method: 'CASH_ON_DELIVERY'
      }).then(function(res) {
        isPlacingOrder = false;
        if (res.status >= 400 || !res.data) {
          errorMsg = 'Failed to place order. Please try again.';
          hasError = true;
          m.redraw();
          return;
        }
        Data.CartStore.clear();
        m.route.set('/orders/' + res.data.order_id + '/confirmed');
      }).catch(function() {
        isPlacingOrder = false;
        errorMsg = COPY.common.error.generic;
        hasError = true;
        m.redraw();
      });
    }

    function FieldRow(fieldName, label, opts) {
      opts = opts || {};
      var isRequired = required(fieldName);
      var isTextArea = opts.textarea;
      var placeholder = opts.placeholder || '';

      return m('div', { class: 'vstack gap-xs' }, [
        m('label', { class: 'text-sm font-bold', style: { color: 'var(--text)' } },
          label + (isRequired ? ' \u2022' : '')
        ),
        isTextArea ? m('textarea', {
          class: 'form-input',
          placeholder: placeholder,
          rows: 2,
          style: { resize: 'vertical', borderColor: hasFieldError(fieldName) ? '#DE350B' : 'var(--border)' },
          value: fields[fieldName],
          oninput: function(e) { fields[fieldName] = e.target.value; }
        }) : m('input', {
          class: 'form-input',
          type: opts.type || 'text',
          placeholder: placeholder,
          style: { borderColor: hasFieldError(fieldName) ? '#DE350B' : 'var(--border)' },
          value: fields[fieldName],
          oninput: function(e) { fields[fieldName] = e.target.value; }
        }),
        hasFieldError(fieldName) ? m('div', { class: 'text-sm text-danger' }, label + ' is required') : null
      ]);
    }

    return {
      oninit: function() { loadCart(); },
      view: function() {
        var totalDisplay = cartTotals ? Data.formatMoney(cartTotals.total, 'KES') : 'KES 0';
        var cartEmpty = !cartTotals || cartTotals.count === 0;

        var header = m('div', { class: 'page-header' }, [
          m('button', { class: 'back-btn', onclick: function() { m.route.set('/cart'); } }, '\u2190'),
          m('div', { class: 'page-title' }, COPY.checkout.title)
        ]);

        var body = m('div', { class: 'vstack gap-lg' }, [
          hasError ? m(Components.ErrorBanner, {
            message: errorMsg,
            ondismiss: function() { hasError = false; }
          }) : null,

          m('div', { class: 'section-title' }, 'Delivery Information'),
          m('div', { class: 'vstack gap-md' }, [
            m('div', { class: 'hstack gap-md' }, [
              m('div', { style: { flex: 1 } }, FieldRow('recipient_name', COPY.checkout.recipient_name)),
              m('div', { style: { flex: 1 } }, FieldRow('recipient_phone', COPY.checkout.phone, { type: 'tel', placeholder: '+254 7XX XXX XXX' }))
            ]),
            FieldRow('address_line1', COPY.checkout.address_line1, { placeholder: 'e.g. 123 Kimathi Street' }),
            FieldRow('address_line2', COPY.checkout.address_line2, { placeholder: 'Building name, floor (optional)' }),
            m('div', { class: 'hstack gap-md' }, [
              m('div', { style: { flex: 1 } }, FieldRow('locality', COPY.checkout.locality, { placeholder: 'e.g. Kilimani' })),
              m('div', { style: { flex: 1 } }, FieldRow('city', COPY.checkout.city, { placeholder: 'e.g. Nairobi' }))
            ]),
            m('div', { class: 'hstack gap-md' }, [
              m('div', { style: { flex: 1 } }, FieldRow('region', COPY.checkout.region, { placeholder: 'e.g. Nairobi County' })),
              m('div', { style: { flex: 1 } }, FieldRow('country', COPY.checkout.country))
            ]),
            FieldRow('instructions', COPY.checkout.instructions, { textarea: true, placeholder: 'e.g. Ring bell twice, gate code #1234' }),
            FieldRow('note', COPY.checkout.note, { textarea: true, placeholder: 'Any additional notes for the seller' })
          ]),

          m('div', { class: 'divider' }),

          m('div', { class: 'section-title' }, COPY.checkout.review.title),
          cartEmpty
            ? m('div', { class: 'text-sm text-muted pad-md' }, COPY.cart.empty)
            : m('div', { class: 'vstack gap-sm' },
              cartTotals.items.map(function(item) {
                var lineTotal = Data.formatMoney(item.line_total_minor, item.currency);
                return m('div', { key: item.product_id, class: 'hstack justify-between items-center', style: { padding: '6px 0' } }, [
                  m('div', { class: 'hstack gap-sm items-center flex-1' }, [
                    m('span', { class: 'text-sm' }, item.product_name + ' \u00d7 ' + item.quantity)
                  ]),
                  m('span', { class: 'text-sm font-bold' }, lineTotal)
                ]);
              }),
              m('div', { class: 'divider' }),
              m('div', { class: 'hstack justify-between items-center' }, [
                m('span', { class: 'text-md font-bold' }, COPY.orders.detail.total),
                m('span', { class: 'text-lg font-bold text-primary' }, totalDisplay)
              ])
            ),
          m('div', { class: 'hstack gap-sm items-center', style: { padding: '10px 12px', background: 'var(--warning-light)', borderRadius: '8px' } }, [
            m('span', { style: { fontSize: '18px' } }, '\uD83D\uDCB5'),
            m('div', { class: 'vstack gap-xs' }, [
              m('span', { class: 'text-sm font-bold' }, 'Payment'),
              m('span', { class: 'text-sm text-secondary' }, COPY.orders.detail.cod)
            ])
          ])
        ]);

        var footer = m('div', { class: 'sticky-footer' }, [
          m(Components.PrimaryBtn, {
            label: isPlacingOrder ? COPY.checkout.placing : COPY.checkout.confirm,
            enabled: !cartEmpty && !isPlacingOrder,
            loading: isPlacingOrder,
            onclick: onSubmit
          })
        ]);

        return m(Layouts.DefaultMobileLayout, { header: header, body: body, footer: footer });
      }
    };
  }

  // ─── OrderConfirmation ─────────────────────────────────────────────────

  function OrderConfirmation() {
    var orderNo = '';

    return {
      oninit: function(vnode) {
        var orderId = m.route.param('order_id');
        Data.apiStub('GET /orders/:id', { id: orderId }).then(function(res) {
          if (res.data && res.data.order_no) {
            orderNo = res.data.order_no;
          } else {
            orderNo = orderId;
          }
          m.redraw();
        });
      },
      view: function() {
        var header = null;

        var body = m('div', { class: 'vstack gap-xl items-center', style: { padding: '48px 16px', textAlign: 'center' } }, [
          m('div', { style: { width: '80px', height: '80px', borderRadius: '50%', background: '#E3FCEF', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto' } }, [
            m('span', { style: { fontSize: '40px', color: '#006644' } }, '\u2713')
          ]),
          m('div', { class: 'text-xl font-bold' }, COPY.orders.confirmation.title),
          m('div', { class: 'text-md text-secondary' },
            orderNo ? COPY.orders.confirmation.message.replace('{order_no}', orderNo) : 'Your order has been placed.'
          ),
          m('div', {
            class: 'card pad-lg',
            style: { width: '100%', textAlign: 'center' }
          }, [
            m('div', { class: 'text-sm text-muted' }, 'Order Number'),
            m('div', { class: 'text-lg font-bold', style: { color: 'var(--primary)' } }, orderNo || '...')
          ]),
          m('div', { class: 'vstack gap-md', style: { width: '100%' } }, [
            m(Components.PrimaryBtn, {
              label: 'View My Orders',
              enabled: true,
              loading: false,
              onclick: function() { m.route.set('/orders/my'); }
            }),
            m('button', {
              onclick: function() { m.route.set('/catalog'); },
              style: {
                width: '100%', padding: '14px 20px', borderRadius: '8px', border: '1px solid #0052CC',
                background: '#fff', color: '#0052CC', fontSize: '15px', fontWeight: '600', cursor: 'pointer'
              }
            }, 'Continue Shopping')
          ])
        ]);

        return m(Layouts.DefaultMobileLayout, { header: header, body: body });
      }
    };
  }

  // ─── MyOrders ──────────────────────────────────────────────────────────

  function MyOrders() {
    var orders = [];
    var isFirstLoad = true;
    var isRefreshing = false;
    var hasError = false;
    var errorMsg = '';
    var selectedStatus = null;

    var statusFilters = [
      { value: null, label: 'All' },
      { value: 'PENDING', label: 'Pending' },
      { value: 'CLAIMED', label: 'Claimed' },
      { value: 'READY_FOR_PICKUP', label: 'Ready' },
      { value: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
      { value: 'DELIVERED', label: 'Delivered' },
      { value: 'CUSTOMER_CANCELLED', label: 'Cancelled' }
    ];

    function loadOrders() {
      hasError = false;
      Data.apiStub('GET /orders/my').then(function(res) {
        if (res.status >= 400 || !res.data) {
          hasError = true;
          errorMsg = COPY.common.error.generic;
        } else {
          orders = res.data.orders || [];
        }
        isFirstLoad = false;
        m.redraw();
      }).catch(function() {
        hasError = true;
        errorMsg = COPY.common.error.generic;
        isFirstLoad = false;
        m.redraw();
      });
    }

    function onRefresh() {
      isRefreshing = true;
      Data.apiStub('GET /orders/my').then(function(res) {
        if (res.data) orders = res.data.orders || [];
        isRefreshing = false;
        m.redraw();
      }).catch(function() {
        isRefreshing = false;
        m.redraw();
      });
    }

    function filteredOrders() {
      if (!selectedStatus) return orders;
      return orders.filter(function(o) { return o.order_status === selectedStatus; });
    }

    function itemCount(order) {
      if (!order.order_items) return 0;
      return order.order_items.reduce(function(sum, it) { return sum + (it.quantity || 1); }, 0);
    }

    return {
      oninit: function() { loadOrders(); },
      view: function() {
        var header = m('div', { class: 'vstack gap-md' }, [
          m('div', { class: 'hstack justify-between items-center' }, [
            m('div', { class: 'page-title' }, COPY.orders.my.title),
            m('button', {
              style: {
                background: isRefreshing ? '#DFE1E6' : '#F4F5F7', border: '1px solid #DFE1E6',
                borderRadius: '6px', padding: '6px 12px', fontSize: '13px', cursor: isRefreshing ? 'default' : 'pointer',
                color: isRefreshing ? '#97A0AF' : 'var(--text)'
              },
              disabled: isRefreshing,
              onclick: onRefresh
            }, isRefreshing ? 'Refreshing...' : '\u21BB Refresh')
          ]),
          m('div', { class: 'filter-pills' },
            statusFilters.map(function(f) {
              var active = selectedStatus === f.value;
              return m('div', {
                key: f.label,
                class: 'filter-pill' + (active ? ' active' : ''),
                onclick: function() { selectedStatus = f.value; }
              }, f.label);
            })
          )
        ]);

        var body;
        if (isFirstLoad) {
          body = m(Components.SkeletonLoader, { count: 5, type: 'card', visible: true });
        } else if (hasError) {
          body = m(Components.ErrorBanner, {
            message: errorMsg,
            retryAction: loadOrders,
            retryLabel: COPY.common.retry
          });
        } else {
          var filtered = filteredOrders();
          if (filtered.length === 0) {
            body = m(Components.EmptyState, {
              icon: '\uD83D\uDCCB',
              title: COPY.orders.my.empty,
              subtitle: '',
              actionLabel: 'Browse Products',
              actionFn: function() { m.route.set('/catalog'); }
            });
          } else {
            body = filtered.map(function(order) {
              return m('div', {
                key: order.order_id,
                class: 'card card-tap pad-md vstack gap-sm',
                onclick: function() { m.route.set('/orders/' + order.order_id); }
              }, [
                m('div', { class: 'hstack justify-between items-center' }, [
                  m('span', { class: 'text-lg font-bold' }, order.order_no),
                  m(Components.StatusBadge, { status: order.order_status, label: Components.mapStatusLabel(order.order_status) })
                ]),
                m('div', { class: 'hstack justify-between items-center' }, [
                  m('span', { class: 'text-sm text-secondary' }, itemCount(order) + ' items'),
                  m('span', { class: 'font-bold' }, Data.formatMoney(order.order_total_minor, order.order_currency))
                ]),
                m('div', { class: 'text-xs text-muted' }, order.delivery_area_summary || ''),
                m('div', { class: 'text-xs text-muted text-end' }, formatDate(order.order_created_at))
              ]);
            });
          }
        }

        return m(Layouts.DefaultMobileLayout, { header: header, body: body });
      }
    };
  }

  // ─── CustomerOrderDetail ───────────────────────────────────────────────

  function CustomerOrderDetail() {
    var order = null;
    var isFirstLoad = true;
    var hasError = false;
    var errorMsg = '';
    var cancelDialogVisible = false;
    var isCancelling = false;
    var cancelError = '';

    var CANCELLABLE_STATUSES = ['PENDING', 'CLAIMED', 'READY_FOR_PICKUP'];

    function canCancel() {
      if (!order) return false;
      return CANCELLABLE_STATUSES.indexOf(order.order_status) >= 0;
    }

    function isCancelled() {
      return order && order.order_status === 'CUSTOMER_CANCELLED';
    }

    function loadOrder() {
      var orderId = m.route.param('order_id');
      hasError = false;
      Data.apiStub('GET /orders/:id', { id: orderId }).then(function(res) {
        if (res.status >= 400 || !res.data) {
          hasError = true;
          errorMsg = 'Order not found';
        } else {
          order = res.data;
        }
        isFirstLoad = false;
        m.redraw();
      }).catch(function() {
        hasError = true;
        errorMsg = COPY.common.error.generic;
        isFirstLoad = false;
        m.redraw();
      });
    }

    function onCancelConfirm() {
      isCancelling = true;
      cancelError = '';
      Data.apiStub('POST /orders/:id/cancel', { id: order.order_id }).then(function(res) {
        isCancelling = false;
        cancelDialogVisible = false;
        if (res.status >= 400) {
          cancelError = 'Failed to cancel order. Please try again.';
        } else {
          order.order_status = 'CUSTOMER_CANCELLED';
        }
        m.redraw();
      }).catch(function() {
        isCancelling = false;
        cancelDialogVisible = false;
        cancelError = COPY.common.error.generic;
        m.redraw();
      });
    }

    return {
      oninit: function() { loadOrder(); },
      view: function() {
        var header = m('div', { class: 'page-header' }, [
          m('button', { class: 'back-btn', onclick: function() { history.back(); } }, '\u2190'),
          m('div', { class: 'page-title' }, COPY.orders.detail.order_no)
        ]);

        var body;
        if (isFirstLoad) {
          body = m(Components.SkeletonLoader, { count: 5, type: 'card', visible: true });
        } else if (hasError || !order) {
          body = m(Components.ErrorBanner, {
            message: errorMsg,
            retryAction: loadOrder,
            retryLabel: COPY.common.retry
          });
        } else {
          body = m('div', { class: 'vstack gap-lg' }, [
            isCancelled() ? m('div', { class: 'warning-banner' }, COPY.orders.detail.cancelled) : null,

            m('div', { class: 'card pad-md vstack gap-sm' }, [
              m('div', { class: 'hstack justify-between items-center' }, [
                m('span', { class: 'text-lg font-bold' }, order.order_no),
                m(Components.StatusBadge, { status: order.order_status, label: Components.mapStatusLabel(order.order_status) })
              ]),
              m('div', { class: 'text-sm text-muted' }, formatDateTime(order.order_created_at))
            ]),

            m('div', { class: 'vstack gap-sm' }, [
              m('div', { class: 'section-title' }, COPY.orders.detail.items),
              order.order_items && order.order_items.length > 0 ? order.order_items.map(function(item, idx) {
                var lineTotal = Data.formatMoney(item.line_total_minor || (item.unit_price_minor * item.quantity), order.order_currency);
                return m('div', { key: 'item_' + idx, class: 'card pad-md vstack gap-xs' }, [
                  m('div', { class: 'text-md font-bold' }, item.product_name),
                  m('span', { class: 'text-sm text-secondary' },
                    item.vendor_name + ' \u00d7 ' + item.size_code + ' \u00d7 ' + (item.quantity || 1)
                  ),
                  m('div', { class: 'text-end' }, [
                    m('span', { class: 'font-bold' }, lineTotal)
                  ])
                ]);
              }) : m('div', { class: 'text-sm text-muted pad-sm' }, 'No items')
            ]),

            m('div', { class: 'vstack gap-sm' }, [
              m('div', { class: 'section-title' }, COPY.orders.detail.delivery_address),
              m('div', { class: 'card pad-md vstack gap-xs' }, [
                order.delivery_recipient_name ? m('div', { class: 'text-md font-bold' }, order.delivery_recipient_name) : null,
                order.delivery_address_line1 ? m('div', { class: 'text-sm' }, order.delivery_address_line1) : null,
                order.delivery_area_summary ? m('div', { class: 'text-sm text-secondary' }, order.delivery_area_summary) : null,
                order.delivery_recipient_phone ? m('div', { class: 'text-sm text-muted' }, order.delivery_recipient_phone) : null,
                order.customer_note ? m('div', { class: 'text-sm', style: { fontStyle: 'italic', marginTop: '4px' } }, 'Note: ' + order.customer_note) : null,
                !order.delivery_recipient_name && !order.delivery_address_line1 ? m('div', { class: 'text-sm text-muted' }, 'Address details not available') : null
              ])
            ]),

            m('div', { class: 'card pad-md' }, [
              m('div', { class: 'hstack justify-between items-center' }, [
                m('span', { class: 'text-lg font-bold' }, COPY.orders.detail.total),
                m('span', { class: 'text-lg font-bold text-primary' }, Data.formatMoney(order.order_total_minor, order.order_currency))
              ])
            ]),

            m('div', { class: 'hstack gap-sm items-center', style: { padding: '10px 12px', background: 'var(--warning-light)', borderRadius: '8px' } }, [
              m('span', { style: { fontSize: '18px' } }, '\uD83D\uDCB5'),
              m('span', { class: 'text-sm font-bold' }, COPY.orders.detail.cod)
            ])
          ]);
        }

        var footer = null;
        if (order && canCancel() && !isCancelled()) {
          footer = m('div', { class: 'sticky-footer' }, [
            m('button', {
              onclick: function() { cancelDialogVisible = true; },
              style: {
                width: '100%', padding: '14px 20px', borderRadius: '8px', border: 'none',
                background: '#DE350B', color: '#fff', fontSize: '15px', fontWeight: '600', cursor: 'pointer'
              }
            }, COPY.orders.detail.cancel)
          ]);
        } else if (canCancel() === false && !isCancelled() && order && order.order_status !== 'DELIVERED') {
          footer = m('div', { class: 'sticky-footer' }, [
            m('div', { class: 'text-sm text-center text-muted pad-md' }, COPY.orders.detail.not_cancellable)
          ]);
        }

        var overlay = cancelDialogVisible ? m(Components.ConfirmationDialog, {
          title: COPY.orders.detail.cancel_confirmation.title,
          message: COPY.orders.detail.cancel_confirmation.message + (cancelError ? ' ' + cancelError : ''),
          confirmLabel: isCancelling ? 'Cancelling...' : COPY.orders.detail.cancel,
          cancelLabel: COPY.common.cancel,
          destructive: true,
          open: true,
          onConfirm: isCancelling ? null : onCancelConfirm,
          onCancel: function() { cancelDialogVisible = false; cancelError = ''; }
        }) : null;

        return m(Layouts.DefaultMobileLayout, { header: header, body: body, footer: footer, overlay: overlay });
      }
    };
  }

  return {
    Cart: Cart,
    Checkout: Checkout,
    OrderConfirmation: OrderConfirmation,
    MyOrders: MyOrders,
    CustomerOrderDetail: CustomerOrderDetail
  };
})();
