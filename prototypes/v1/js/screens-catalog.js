window.App = window.App || {};

window.App.ScreensCatalog = (function() {
  var COPY = window.App.COPY;
  var Data = window.App.Data;
  var State = window.App.State;
  var Components = window.App.Components;
  var Layouts = window.App.Layouts;

  // ─── CatalogProductList ───────────────────────────────────────────────

  function CatalogProductList() {
    var products = [];
    var vendors = [];
    var sizes = [];
    var is_loading = true;
    var is_refreshing = false;
    var has_error = false;
    var error_msg = '';
    var selected_vendor_id = null;
    var selected_size_id = null;
    var next_cursor = null;
    var has_next_page = false;

    // pull-to-refresh state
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
          loadProducts(true);
        }
        pullStartY = 0;
        pullDistance = 0;
        m.redraw();
      }, { passive: true });
    }

    function loadVendors() {
      Data.apiStub('GET /catalog/vendors').then(function(res) {
        if (res.status === 200) {
          vendors = res.data.filter(function(v) { return v.vendor_status === 'ACTIVE'; });
          m.redraw();
        }
      });
    }

    function loadSizes() {
      Data.apiStub('GET /catalog/sizes').then(function(res) {
        if (res.status === 200) {
          sizes = res.data;
          m.redraw();
        }
      });
    }

    function loadProducts(isRefresh) {
      if (isRefresh) {
        is_refreshing = true;
      } else {
        is_loading = true;
        has_error = false;
        error_msg = '';
      }

      var params = { status: 'ACTIVE' };
      if (selected_vendor_id) params.vendor_id = selected_vendor_id;
      if (selected_size_id) params.size_category_id = selected_size_id;

      Data.apiStub('GET /catalog/products', params).then(function(res) {
        if (res.status === 200) {
          products = res.data.products;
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

    function onFilterChange() {
      loadProducts(false);
    }

    function clearFilters() {
      selected_vendor_id = null;
      selected_size_id = null;
      loadProducts(false);
    }

    function hasActiveFilters() {
      return !!(selected_vendor_id || selected_size_id);
    }

    function renderSkeletons() {
      return m(Components.SkeletonLoader, { count: 5, type: 'card', visible: true });
    }

    function renderError() {
      return m(Components.ErrorBanner, {
        message: error_msg,
        retryAction: function() { loadProducts(false); },
        retryLabel: COPY.common.retry
      });
    }

    function renderEmpty() {
      return m(Components.EmptyState, {
        icon: '\uD83D\uDCED',
        title: COPY.catalog.empty,
        subtitle: hasActiveFilters() ? 'No products match your filters.' : undefined
      });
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

    function renderFilterBar() {
      return m('div', { class: 'hstack gap-sm', style: { marginTop: '4px', flexWrap: 'wrap' } }, [
        m('select', {
          class: 'form-select',
          style: { flex: '1 1 0', minWidth: '0', fontSize: '13px', padding: '8px 10px' },
          value: selected_vendor_id || '',
          onchange: function(e) {
            selected_vendor_id = e.target.value || null;
            onFilterChange();
          }
        }, [
          m('option', { value: '' }, COPY.catalog.filter.vendor),
          vendors.map(function(v) {
            return m('option', { value: v.vendor_id }, v.vendor_name);
          })
        ]),
        m('select', {
          class: 'form-select',
          style: { flex: '1 1 0', minWidth: '0', fontSize: '13px', padding: '8px 10px' },
          value: selected_size_id || '',
          onchange: function(e) {
            selected_size_id = e.target.value || null;
            onFilterChange();
          }
        }, [
          m('option', { value: '' }, COPY.catalog.filter.size),
          sizes.map(function(s) {
            return m('option', { value: s.size_category_id }, s.size_code);
          })
        ]),
        hasActiveFilters() ? m('button', {
          style: {
            padding: '8px 12px', border: '1px solid #DFE1E6', borderRadius: '6px',
            background: '#fff', color: '#5E6C84', fontSize: '13px', cursor: 'pointer',
            whiteSpace: 'nowrap', flexShrink: '0'
          },
          onclick: clearFilters
        }, 'Clear') : null
      ]);
    }

    return {
      oninit: function() {
        loadVendors();
        loadSizes();
        loadProducts(false);
      },
      view: function() {
        var headerChildren = [
          m('div', { class: 'page-header', style: { padding: '0', margin: '0' } }, [
            m('div', { class: 'page-title' }, COPY.catalog.title)
          ]),
          renderPullIndicator(),
          renderFilterBar()
        ];

        var bodyContent;
        if (is_loading && !is_refreshing) {
          bodyContent = renderSkeletons();
        } else if (has_error) {
          bodyContent = renderError();
        } else if (products.length === 0) {
          bodyContent = renderEmpty();
        } else {
          bodyContent = products.map(function(p) {
            return m('div', {
              key: p.product_id,
              class: 'card card-tap',
              style: { padding: '16px' },
              onclick: function() {
                m.route.set('/catalog/' + p.product_id);
              }
            }, [
              m('div', { class: 'hstack justify-between items-start' }, [
                m('div', { class: 'vstack gap-xs', style: { flex: 1, minWidth: '0' } }, [
                  m('div', { class: 'font-bold', style: { fontSize: '16px', lineHeight: '1.3' } }, p.product_name),
                  m('div', { class: 'hstack gap-sm', style: { marginTop: '6px' } }, [
                    m('span', { class: 'status-badge blue' }, p.vendor_name),
                    m('span', { class: 'status-badge teal' }, p.size_code)
                  ])
                ]),
                m('div', { class: 'vstack gap-xs items-end', style: { flexShrink: '0', marginLeft: '12px' } }, [
                  m('div', { class: 'font-bold', style: { fontSize: '16px', color: '#172B4D', whiteSpace: 'nowrap' } },
                    Data.formatMoney(p.active_price_minor, p.currency)),
                  m('div', { class: 'text-muted text-xs', style: { marginTop: '2px' } }, p.sku)
                ])
              ])
            ]);
          });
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

  // ─── ProductDetail ────────────────────────────────────────────────────

  function ProductDetail() {
    var product = null;
    var current_product_id = null;
    var is_loading = true;
    var has_error = false;
    var error_msg = '';
    var quantity = 1;
    var is_adding_to_cart = false;
    var cart_success = false;
    var toast_msg = '';
    var toast_timer = null;

    function loadProduct(id) {
      current_product_id = id;
      is_loading = true;
      has_error = false;
      error_msg = '';
      quantity = 1;
      cart_success = false;
      toast_msg = '';

      Data.apiStub('GET /catalog/products/:id', { id: id }).then(function(res) {
        if (res.status === 200) {
          product = res.data;
          has_error = false;
        } else if (res.status === 404) {
          has_error = true;
          error_msg = 'Product not found.';
        } else {
          has_error = true;
          error_msg = COPY.common.error.server;
        }
        is_loading = false;
        m.redraw();
      });
    }

    function showToast(msg) {
      toast_msg = msg;
      if (toast_timer) clearTimeout(toast_timer);
      toast_timer = setTimeout(function() {
        toast_msg = '';
        m.redraw();
      }, 2000);
      m.redraw();
    }

    function addToCart() {
      if (!product || !product.is_sellable || is_adding_to_cart) return;
      is_adding_to_cart = true;

      // simulate brief network delay then persist
      setTimeout(function() {
        Data.CartStore.addItem(product, quantity);
        cart_success = true;
        quantity = 1;
        is_adding_to_cart = false;
        showToast('Added to cart');
        m.redraw();
      }, 200);
    }

    function renderLoading() {
      return m(Layouts.DefaultMobileLayout, {
        header: m('div', { class: 'page-header' }, [
          m('button', { class: 'back-btn', onclick: function() { history.back(); } }, '\u2190'),
          m('div', { class: 'page-title' }, '')
        ]),
        body: m('div', { class: 'vstack gap-sm' }, [
          m('div', { class: 'skeleton-card', style: { height: '120px' } }),
          m('div', { class: 'skeleton-card', style: { height: '80px' } }),
          m('div', { class: 'skeleton-card', style: { height: '120px' } })
        ])
      });
    }

    function renderError() {
      return m(Layouts.DefaultMobileLayout, {
        header: m('div', { class: 'page-header' }, [
          m('button', { class: 'back-btn', onclick: function() { history.back(); } }, '\u2190'),
          m('div', { class: 'page-title' }, 'Error')
        ]),
        body: m(Components.ErrorBanner, {
          message: error_msg,
          retryAction: function() { loadProduct(current_product_id); },
          retryLabel: COPY.common.retry
        })
      });
    }

    function renderNotFound() {
      return m(Layouts.DefaultMobileLayout, {
        header: m('div', { class: 'page-header' }, [
          m('button', { class: 'back-btn', onclick: function() { history.back(); } }, '\u2190'),
          m('div', { class: 'page-title' }, '')
        ]),
        body: m(Components.EmptyState, { icon: '\u26A0', title: 'Product not found' })
      });
    }

    function renderDetail() {
      var header = m('div', { class: 'page-header' }, [
        m('button', { class: 'back-btn', onclick: function() { history.back(); } }, '\u2190'),
        m('div', { class: 'page-title' }, product.product_name)
      ]);

      var body = m('div', { class: 'vstack gap-lg' }, [
        // Product hero
        m('div', { class: 'card', style: { padding: '20px' } }, [
          m('div', { style: { fontSize: '24px', fontWeight: '700', lineHeight: '1.3', marginBottom: '14px' } }, product.product_name),
          m('div', { class: 'hstack gap-sm' }, [
            m('span', { class: 'status-badge blue' }, product.vendor_name),
            m('span', { class: 'status-badge teal' }, product.size_code)
          ])
        ]),

        // Price
        m('div', { class: 'card', style: { padding: '20px' } }, [
          m('div', { class: 'text-sm text-muted', style: { marginBottom: '10px' } }, COPY.catalog.detail.price),
          m('div', { style: { fontSize: '28px', fontWeight: '700', color: '#172B4D' } },
            Data.formatMoney(product.active_price_minor, product.currency))
        ]),

        // Detail meta
        m('div', { class: 'card', style: { padding: '16px' } }, [
          m('div', { class: 'vstack' }, [
            m('div', { class: 'hstack justify-between', style: { padding: '8px 0' } }, [
              m('span', { class: 'text-sm text-muted' }, COPY.catalog.detail.vendor),
              m('span', { class: 'text-sm font-bold' }, product.vendor_name)
            ]),
            m('div', { class: 'divider', style: { margin: '0' } }),
            m('div', { class: 'hstack justify-between', style: { padding: '8px 0' } }, [
              m('span', { class: 'text-sm text-muted' }, COPY.catalog.detail.size),
              m('span', { class: 'text-sm font-bold' }, product.size_code + ' (' + product.size_weight_kg + ' KG)')
            ]),
            m('div', { class: 'divider', style: { margin: '0' } }),
            m('div', { class: 'hstack justify-between', style: { padding: '8px 0' } }, [
              m('span', { class: 'text-sm text-muted' }, 'SKU'),
              m('span', { class: 'text-sm', style: { fontFamily: 'monospace', fontWeight: '600' } }, product.sku)
            ])
          ])
        ]),

        // Not sellable notice
        product.is_sellable ? null : m('div', { class: 'warning-banner' },
          'This product is currently unavailable.')
      ]);

      var footer = null;
      if (product.is_sellable) {
        footer = m('div', { class: 'hstack justify-between items-center' }, [
          m('div', { class: 'stepper' }, [
            m('button', {
              class: 'stepper-btn',
              disabled: quantity <= 1,
              onclick: function() {
                if (quantity > 1) { quantity--; }
              }
            }, '\u2212'),
            m('div', { class: 'stepper-value' }, '' + quantity),
            m('button', {
              class: 'stepper-btn',
              disabled: quantity >= 99,
              onclick: function() {
                if (quantity < 99) { quantity++; }
              }
            }, '+')
          ]),
          m('button', {
            disabled: is_adding_to_cart,
            style: {
              padding: '14px 24px', borderRadius: '8px', border: 'none',
              fontSize: '15px', fontWeight: '600',
              cursor: is_adding_to_cart ? 'default' : 'pointer',
              background: is_adding_to_cart ? '#DFE1E6' : '#0052CC',
              color: is_adding_to_cart ? '#97A0AF' : '#fff',
              minWidth: '130px'
            },
            onclick: addToCart
          }, is_adding_to_cart ? 'Adding\u2026' : COPY.catalog.detail.add_to_cart)
        ]);
      }

      var overlay = toast_msg ? m('div', { class: 'toast' }, toast_msg) : null;

      return m(Layouts.DefaultMobileLayout, {
        header: header,
        body: body,
        footer: footer,
        overlay: overlay
      });
    }

    return {
      oninit: function(vnode) {
        loadProduct(vnode.attrs.product_id);
      },
      view: function() {
        if (is_loading) return renderLoading();
        if (has_error && error_msg === 'Product not found.') return renderNotFound();
        if (has_error) return renderError();
        if (!product) return renderNotFound();
        return renderDetail();
      }
    };
  }

  return {
    CatalogProductList: CatalogProductList,
    ProductDetail: ProductDetail
  };
})();
