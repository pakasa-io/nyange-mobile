window.App = window.App || {};

window.App.ScreensAdmin = (function() {
  var COPY = window.App.COPY;
  var Data = window.App.Data;
  var State = window.App.State;
  var Components = window.App.Components;
  var Layouts = window.App.Layouts;

  // Helpers
  function backBtn(route) {
    return m('button', { class: 'back-btn', onclick: function() { m.route.set(route); } }, '\u2190');
  }

  function pageTitle(title, rightAction) {
    return m('div', { class: 'hstack justify-between items-center' }, [
      m('div', { class: 'page-title', style: { margin: 0 } }, title),
      rightAction || null
    ]);
  }

  function FAB(route) {
    return m('button', {
      style: {
        position: 'fixed', bottom: '80px', right: '20px', width: '56px', height: '56px',
        borderRadius: '50%', background: '#0052CC', color: '#fff', fontSize: '28px',
        border: 'none', cursor: 'pointer', boxShadow: '0 4px 12px rgba(0,82,204,0.3)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100
      },
      onclick: function() { m.route.set(route); }
    }, '+');
  }

  function sectionCard(title, children) {
    return m('div', { class: 'card', style: { padding: '16px' } }, [
      title ? m('div', { style: { fontSize: '13px', fontWeight: '600', color: '#5E6C84', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.5px' } }, title) : null,
      children || null
    ]);
  }

  function detailRow(label, value, opts) {
    opts = opts || {};
    return m('div', { class: 'hstack justify-between items-center', style: { padding: '10px 0', borderBottom: opts.last ? 'none' : '1px solid #F4F5F7' } }, [
      m('span', { style: { fontSize: '13px', color: '#5E6C84' } }, label),
      m('span', { style: { fontSize: '14px', fontWeight: '600', color: '#172B4D' } }, value || '\u2014')
    ]);
  }

  function formField(label, value, oninput, opts) {
    opts = opts || {};
    var isRequired = opts.required;
    return m('div', {}, [
      m('label', {
        style: {
          fontSize: '13px', fontWeight: '600', color: '#5E6C84',
          display: 'block', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.5px'
        }
      }, label + (isRequired ? ' \u2022' : '')),
      opts.textarea
        ? m('textarea', {
            value: value, oninput: oninput,
            placeholder: opts.placeholder || '',
            rows: opts.rows || 2,
            style: {
              width: '100%', padding: '12px 14px', borderRadius: '8px', border: '1.5px solid #DFE1E6',
              fontSize: '15px', outline: 'none', boxSizing: 'border-box',
              color: '#172B4D', background: '#FAFBFC', resize: 'vertical'
            }
          })
        : m('input', {
            type: opts.type || 'text',
            value: value, oninput: oninput,
            placeholder: opts.placeholder || '',
            style: {
              width: '100%', padding: '14px 16px', borderRadius: '10px', border: '1.5px solid #DFE1E6',
              fontSize: '15px', outline: 'none', boxSizing: 'border-box',
              color: '#172B4D', background: '#FAFBFC'
            }
          })
    ]);
  }

  // ========================================================================
  // OUTLET LIST  (/outlets)
  // ========================================================================
  function OutletList() {
    var outlets = [];
    var is_loading = true;
    var has_error = false;
    var error_msg = '';

    function loadData() {
      is_loading = true;
      has_error = false;
      Data.apiStub('GET /outlets').then(function(res) {
        if (res.status === 200) {
          outlets = res.data.outlets || [];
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

    return {
      oninit: loadData,
      view: function() {
        var header = pageTitle(COPY.outlet.list.title);

        var body;
        if (is_loading) {
          body = m(Components.SkeletonLoader, { count: 5, type: 'card', visible: true });
        } else if (has_error) {
          body = m(Components.ErrorBanner, { message: error_msg, retryAction: loadData, retryLabel: COPY.common.retry });
        } else if (!outlets.length) {
          body = m(Components.EmptyState, { icon: '\uD83C\uDFEA', title: COPY.outlet.list.empty, actionLabel: 'Create Outlet', actionFn: function() { m.route.set('/outlets/create'); } });
        } else {
          body = outlets.map(function(o) {
            return m('div', {
              key: o.outlet_id,
              class: 'card card-tap',
              style: { padding: '16px' },
              onclick: function() { m.route.set('/outlets/' + o.outlet_id); }
            }, [
              m('div', { class: 'hstack justify-between items-start', style: { marginBottom: '8px' } }, [
                m('div', { class: 'vstack gap-xs', style: { flex: 1 } }, [
                  m('div', { style: { fontSize: '16px', fontWeight: '700', color: '#172B4D' } }, o.outlet_name),
                  m('div', { style: { fontSize: '13px', color: '#5E6C84' } }, o.outlet_code)
                ]),
                m(Components.StatusBadge, { status: o.outlet_status, label: Components.mapStatusLabel(o.outlet_status) })
              ]),
              m('div', { style: { fontSize: '13px', color: '#97A0AF' } },
                (o.outlet_address_line1 || '') + (o.outlet_city ? ', ' + o.outlet_city : '')
              )
            ]);
          });
        }

        var overlay = !is_loading && !has_error ? m(FAB, '/outlets/create') : null;

        return m(Layouts.DefaultMobileLayout, {
          header: header,
          body: body,
          footer: m(Layouts.TabShell),
          overlay: overlay
        });
      }
    };
  }

  // ========================================================================
  // OUTLET CREATE  (/outlets/create)
  // ========================================================================
  function OutletCreate() {
    var code = '';
    var name = '';
    var phone = '';
    var address = '';
    var is_saving = false;
    var error_msg = '';

    function doCreate() {
      if (!code.trim() || !name.trim()) return;
      is_saving = true;
      error_msg = '';
      Data.apiStub('POST /outlets', {
        outlet_code: code.trim(),
        outlet_name: name.trim(),
        outlet_phone: phone.trim(),
        outlet_address_line1: address.trim()
      }).then(function(res) {
        is_saving = false;
        if (res.status === 201) {
          m.route.set('/outlets');
        } else {
          error_msg = COPY.common.error.server;
        }
        if (typeof m !== 'undefined') m.redraw();
      }).catch(function() {
        is_saving = false;
        error_msg = COPY.common.error.network;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    return {
      view: function() {
        var header = m('div', { class: 'page-header' }, [
          backBtn('/outlets'),
          m('div', { class: 'page-title' }, COPY.outlet.create.title)
        ]);

        var body = m('div', { class: 'vstack gap-lg' }, [
          error_msg ? m(Components.ErrorBanner, { message: error_msg, dismissable: true, ondismiss: function() { error_msg = ''; } }) : null,
          sectionCard(null, m('div', { class: 'vstack gap-md' }, [
            formField(COPY.outlet.create.code, code, function(e) { code = e.target.value; }, { required: true, placeholder: 'e.g. NBO-001' }),
            formField(COPY.outlet.create.name, name, function(e) { name = e.target.value; }, { required: true, placeholder: 'e.g. Nyange CBD' }),
            formField(COPY.outlet.detail.phone, phone, function(e) { phone = e.target.value; }, { placeholder: '+254 700 100 000' }),
            formField(COPY.outlet.detail.address, address, function(e) { address = e.target.value; }, { placeholder: 'e.g. Moi Avenue' })
          ]))
        ]);

        var footer = m('div', { class: 'sticky-footer' }, [
          m(Components.PrimaryBtn, {
            label: COPY.outlet.create.title,
            enabled: !!code.trim() && !!name.trim() && !is_saving,
            loading: is_saving,
            onclick: doCreate
          })
        ]);

        return m(Layouts.DefaultMobileLayout, { header: header, body: body, footer: footer });
      }
    };
  }

  // ========================================================================
  // OUTLET DETAIL  (/outlets/:outlet_id)
  // ========================================================================
  function OutletDetail() {
    var outlet = null;
    var is_loading = true;
    var has_error = false;
    var error_msg = '';
    var is_transitioning = false;
    var transition_error = '';
    var confirm_action = null;
    var confirm_label = '';
    var dialog_open = false;

    function loadData() {
      var id = m.route.param('outlet_id');
      is_loading = true;
      has_error = false;
      Data.apiStub('GET /outlets/:id', { id: id }).then(function(res) {
        if (res.status === 200) {
          outlet = res.data;
        } else {
          has_error = true;
          error_msg = 'Outlet not found.';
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

    function doStatusTransition(newStatus) {
      confirm_action = function() {
        dialog_open = false;
        is_transitioning = true;
        transition_error = '';
        Data.apiStub('GET /outlets').then(function() {
          is_transitioning = false;
          outlet.outlet_status = newStatus;
          if (typeof m !== 'undefined') m.redraw();
        }).catch(function() {
          is_transitioning = false;
          transition_error = COPY.common.error.network;
          if (typeof m !== 'undefined') m.redraw();
        });
      };
      confirm_label = newStatus === 'ACTIVE' ? COPY.outlet.detail.activate : (newStatus === 'SUSPENDED' ? COPY.outlet.detail.suspend : COPY.outlet.detail.close);
      dialog_open = true;
    }

    function statusActions() {
      if (!outlet || is_transitioning) return null;
      var s = outlet.outlet_status;
      var btns = [];
      if (s === 'DRAFT' || s === 'SUSPENDED') {
        btns.push(m('button', {
          style: { flex: 1, padding: '12px 0', borderRadius: '8px', border: 'none', background: '#006644', color: '#fff', fontSize: '14px', fontWeight: '600', cursor: 'pointer' },
          onclick: function() { doStatusTransition('ACTIVE'); }
        }, COPY.outlet.detail.activate));
      }
      if (s === 'ACTIVE') {
        btns.push(m('button', {
          style: { flex: 1, padding: '12px 0', borderRadius: '8px', border: 'none', background: '#FF8B00', color: '#fff', fontSize: '14px', fontWeight: '600', cursor: 'pointer' },
          onclick: function() { doStatusTransition('SUSPENDED'); }
        }, COPY.outlet.detail.suspend));
        btns.push(m('button', {
          style: { flex: 1, padding: '12px 0', borderRadius: '8px', border: 'none', background: '#DE350B', color: '#fff', fontSize: '14px', fontWeight: '600', cursor: 'pointer' },
          onclick: function() { doStatusTransition('CLOSED'); }
        }, COPY.outlet.detail.close));
      }
      if (!btns.length) return null;
      return m('div', { class: 'hstack gap-sm', style: { marginTop: '12px' } }, btns);
    }

    return {
      oninit: loadData,
      view: function() {
        var header = m('div', { class: 'page-header' }, [
          backBtn('/outlets'),
          m('div', { class: 'page-title' }, outlet ? outlet.outlet_name : 'Outlet')
        ]);

        if (is_loading) {
          return m(Layouts.DefaultMobileLayout, {
            header: header,
            body: m(Components.SkeletonLoader, { count: 5, type: 'card', visible: true })
          });
        }

        if (has_error || !outlet) {
          return m(Layouts.DefaultMobileLayout, {
            header: header,
            body: m(Components.ErrorBanner, { message: error_msg || 'Not found', retryAction: loadData, retryLabel: COPY.common.retry })
          });
        }

        var body = m('div', { class: 'vstack gap-lg' }, [
          transition_error ? m(Components.ErrorBanner, { message: transition_error, dismissable: true, ondismiss: function() { transition_error = ''; } }) : null,

          sectionCard(null, m('div', { class: 'vstack' }, [
            m('div', { class: 'hstack justify-between items-center', style: { marginBottom: '16px' } }, [
              m('div', { style: { fontSize: '20px', fontWeight: '700', color: '#172B4D' } }, outlet.outlet_name),
              m(Components.StatusBadge, { status: outlet.outlet_status, label: Components.mapStatusLabel(outlet.outlet_status) })
            ]),
            detailRow(COPY.outlet.detail.code, outlet.outlet_code),
            detailRow(COPY.outlet.detail.phone, outlet.outlet_phone),
            detailRow(COPY.outlet.detail.address, outlet.outlet_address_line1),
            detailRow(COPY.outlet.detail.city, outlet.outlet_city),
            detailRow(COPY.outlet.detail.region, outlet.outlet_region),
            detailRow(COPY.outlet.detail.country, outlet.outlet_country_code, { last: true })
          ])),

          is_transitioning
            ? m('div', { style: { textAlign: 'center', padding: '12px', fontSize: '14px', color: '#5E6C84' } }, 'Updating status\u2026')
            : statusActions()
        ]);

        var overlay = dialog_open ? m(Components.ConfirmationDialog, {
          open: true,
          title: confirm_label,
          message: 'Change outlet status to ' + confirm_label + '?',
          confirmLabel: confirm_label,
          cancelLabel: COPY.common.cancel,
          destructive: confirm_label === COPY.outlet.detail.close,
          onConfirm: confirm_action,
          onCancel: function() { dialog_open = false; }
        }) : null;

        return m(Layouts.DefaultMobileLayout, { header: header, body: body, footer: m(Layouts.TabShell), overlay: overlay });
      }
    };
  }

  // ========================================================================
  // CATALOG VENDORS  (/admin/catalog/vendors)
  // ========================================================================
  function CatalogVendors() {
    var vendors = [];
    var is_loading = true;
    var has_error = false;
    var error_msg = '';
    var status_filter = null;

    function loadData() {
      is_loading = true;
      has_error = false;
      Data.apiStub('GET /catalog/vendors').then(function(res) {
        if (res.status === 200) {
          vendors = res.data || [];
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

    function filtered() {
      if (!status_filter) return vendors;
      return vendors.filter(function(v) { return v.vendor_status === status_filter; });
    }

    return {
      oninit: loadData,
      view: function() {
        var header = [
          pageTitle(COPY.admin.catalog.vendors.title),
          m('div', { class: 'hstack gap-xs', style: { marginTop: '4px' } }, [
            { value: null, label: 'All' },
            { value: 'ACTIVE', label: 'Active' },
            { value: 'INACTIVE', label: 'Inactive' }
          ].map(function(o) {
            var active = status_filter === o.value;
            return m('span', {
              key: o.label,
              class: 'filter-pill' + (active ? ' active' : ''),
              onclick: function() { status_filter = o.value; }
            }, o.label);
          }))
        ];

        var body;
        if (is_loading) {
          body = m(Components.SkeletonLoader, { count: 5, type: 'card', visible: true });
        } else if (has_error) {
          body = m(Components.ErrorBanner, { message: error_msg, retryAction: loadData, retryLabel: COPY.common.retry });
        } else {
          var list = filtered();
          if (!list.length) {
            body = m(Components.EmptyState, { icon: '\uD83C\uDFF7', title: COPY.admin.catalog.vendors.empty, actionLabel: COPY.admin.catalog.vendors.create, actionFn: function() { m.route.set('/admin/catalog/vendors/create'); } });
          } else {
            body = list.map(function(v) {
              return m('div', {
                key: v.vendor_id,
                class: 'card card-tap',
                style: { padding: '16px' },
                onclick: function() { m.route.set('/admin/catalog/vendors/' + v.vendor_id + '/edit'); }
              }, [
                m('div', { class: 'hstack justify-between items-center' }, [
                  m('span', { style: { fontSize: '16px', fontWeight: '600', color: '#172B4D' } }, v.vendor_name),
                  m(Components.StatusBadge, { status: v.vendor_status })
                ])
              ]);
            });
          }
        }

        var overlay = !is_loading && !has_error ? m(FAB, '/admin/catalog/vendors/create') : null;

        return m(Layouts.DefaultMobileLayout, {
          header: header,
          body: body,
          footer: m(Layouts.TabShell),
          overlay: overlay
        });
      }
    };
  }

  // ========================================================================
  // CATALOG VENDOR EDIT  (/admin/catalog/vendors/:vendor_id/edit  or /create)
  // ========================================================================
  function CatalogVendorEdit() {
    var is_create = false;
    var vendor_id = null;
    var is_loading = false;
    var has_error = false;
    var error_msg = '';
    var vendor_name = '';
    var vendor_status = 'ACTIVE';
    var is_saving = false;

    function initData() {
      var id = m.route.param('vendor_id');
      if (!id || id === 'create') {
        is_create = true;
        return;
      }
      is_create = false;
      vendor_id = id;
      is_loading = true;
      Data.apiStub('GET /catalog/vendors/:id', { id: vendor_id }).then(function(res) {
        if (res.status === 200) {
          vendor_name = res.data.vendor_name || '';
          vendor_status = res.data.vendor_status || 'ACTIVE';
        } else {
          has_error = true;
          error_msg = 'Vendor not found.';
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

    function doSave() {
      if (!vendor_name.trim()) return;
      is_saving = true;
      error_msg = '';

      var endpoint = is_create ? 'POST /catalog/vendors' : 'PATCH /catalog/vendors/:id';
      var params = { vendor_name: vendor_name.trim(), vendor_status: vendor_status };
      if (!is_create) params.id = vendor_id;

      Data.apiStub(endpoint, params).then(function(res) {
        is_saving = false;
        if (res.status >= 200 && res.status < 300) {
          m.route.set('/admin/catalog/vendors');
        } else {
          error_msg = COPY.common.error.server;
        }
        if (typeof m !== 'undefined') m.redraw();
      }).catch(function() {
        is_saving = false;
        error_msg = COPY.common.error.network;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    return {
      oninit: initData,
      view: function() {
        var title = is_create ? COPY.admin.catalog.vendors.create : COPY.admin.catalog.vendors.edit;
        var header = m('div', { class: 'page-header' }, [
          backBtn('/admin/catalog/vendors'),
          m('div', { class: 'page-title' }, title)
        ]);

        if (is_loading) {
          return m(Layouts.DefaultMobileLayout, { header: header, body: m(Components.SkeletonLoader, { count: 3, type: 'line', visible: true }) });
        }

        var body = m('div', { class: 'vstack gap-lg' }, [
          error_msg ? m(Components.ErrorBanner, { message: error_msg, dismissable: true, ondismiss: function() { error_msg = ''; } }) : null,
          sectionCard(null, m('div', { class: 'vstack gap-md' }, [
            formField(COPY.admin.catalog.vendors.name, vendor_name, function(e) { vendor_name = e.target.value; }, { required: true, placeholder: 'e.g. ProGas' }),
            m('div', {}, [
              m('label', {
                style: {
                  fontSize: '13px', fontWeight: '600', color: '#5E6C84',
                  display: 'block', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.5px'
                }
              }, COPY.admin.catalog.vendors.status),
              m('div', { class: 'hstack gap-sm', style: { marginTop: '4px' } }, [
                m('label', { style: { display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '14px', color: '#172B4D' } }, [
                  m('input', { type: 'radio', name: 'vendor_status', checked: vendor_status === 'ACTIVE', onchange: function() { vendor_status = 'ACTIVE'; } }),
                  'Active'
                ]),
                m('label', { style: { display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '14px', color: '#172B4D' } }, [
                  m('input', { type: 'radio', name: 'vendor_status', checked: vendor_status === 'INACTIVE', onchange: function() { vendor_status = 'INACTIVE'; } }),
                  'Inactive'
                ])
              ])
            ])
          ]))
        ]);

        var footer = m('div', { class: 'sticky-footer' }, [
          m(Components.PrimaryBtn, {
            label: is_saving ? 'Saving\u2026' : COPY.common.save,
            enabled: !!vendor_name.trim() && !is_saving,
            loading: is_saving,
            onclick: doSave
          })
        ]);

        return m(Layouts.DefaultMobileLayout, { header: header, body: body, footer: footer });
      }
    };
  }

  // ========================================================================
  // CATALOG PRODUCTS  (/admin/catalog/products)
  // ========================================================================
  function CatalogProducts() {
    var products = [];
    var is_loading = true;
    var has_error = false;
    var error_msg = '';

    function loadData() {
      is_loading = true;
      has_error = false;
      Data.apiStub('GET /catalog/products').then(function(res) {
        if (res.status === 200) {
          products = res.data.products || [];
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

    return {
      oninit: loadData,
      view: function() {
        var header = pageTitle(COPY.admin.catalog.products.title);

        var body;
        if (is_loading) {
          body = m(Components.SkeletonLoader, { count: 5, type: 'card', visible: true });
        } else if (has_error) {
          body = m(Components.ErrorBanner, { message: error_msg, retryAction: loadData, retryLabel: COPY.common.retry });
        } else if (!products.length) {
          body = m(Components.EmptyState, { icon: '\uD83D\uDCE6', title: COPY.admin.catalog.products.empty, actionLabel: COPY.admin.catalog.products.create, actionFn: function() { m.route.set('/admin/catalog/products/create'); } });
        } else {
          body = products.map(function(p) {
            return m('div', {
              key: p.product_id,
              class: 'card card-tap',
              style: { padding: '16px' },
              onclick: function() { m.route.set('/admin/catalog/products/' + p.product_id + '/edit'); }
            }, [
              m('div', { class: 'hstack justify-between items-start', style: { marginBottom: '8px' } }, [
                m('div', { class: 'vstack gap-xs', style: { flex: 1, minWidth: '0' } }, [
                  m('div', { style: { fontSize: '15px', fontWeight: '600', color: '#172B4D' } }, p.product_name),
                  m('div', { style: { fontSize: '12px', color: '#97A0AF', fontFamily: 'monospace' } }, p.sku)
                ]),
                m('div', { class: 'vstack gap-xs items-end' }, [
                  m(Components.StatusBadge, { status: p.product_status }),
                  m('span', { style: { fontSize: '14px', fontWeight: '700', color: '#0052CC' } }, Data.formatMoney(p.active_price_minor, p.currency))
                ])
              ]),
              m('div', { class: 'hstack gap-sm' }, [
                m('span', { class: 'status-badge', style: { background: '#F4F5F7', color: '#5E6C84' } }, p.vendor_name),
                m('span', { class: 'status-badge', style: { background: '#F4F5F7', color: '#5E6C84' } }, p.size_code)
              ])
            ]);
          });
        }

        var overlay = !is_loading && !has_error ? m(FAB, '/admin/catalog/products/create') : null;

        return m(Layouts.DefaultMobileLayout, {
          header: header,
          body: body,
          footer: m(Layouts.TabShell),
          overlay: overlay
        });
      }
    };
  }

  // ========================================================================
  // CATALOG PRODUCT EDIT  (/admin/catalog/products/:product_id/edit or /create)
  // ========================================================================
  function CatalogProductEdit() {
    var is_create = false;
    var product_id = null;
    var is_loading = false;
    var has_error = false;
    var error_msg = '';
    var sku = '';
    var name = '';
    var vendor_id = '';
    var size_id = '';
    var price_minor = '';
    var product_status = 'ACTIVE';
    var is_saving = false;
    var vendors = [];
    var sizes = [];

    function loadRefs() {
      Data.apiStub('GET /catalog/vendors').then(function(res) {
        if (res.status === 200) vendors = res.data.filter(function(v) { return v.vendor_status === 'ACTIVE'; });
        if (typeof m !== 'undefined') m.redraw();
      });
      Data.apiStub('GET /catalog/sizes').then(function(res) {
        if (res.status === 200) sizes = res.data;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    function initData() {
      loadRefs();
      var id = m.route.param('product_id');
      if (!id || id === 'create') {
        is_create = true;
        return;
      }
      is_create = false;
      product_id = id;
      is_loading = true;
      Data.apiStub('GET /catalog/products/:id', { id: product_id }).then(function(res) {
        if (res.status === 200) {
          sku = res.data.sku || '';
          name = res.data.product_name || '';
          vendor_id = res.data.vendor_id || '';
          size_id = res.data.size_category_id || '';
          price_minor = String(res.data.active_price_minor || '');
          product_status = res.data.product_status || 'ACTIVE';
        } else {
          has_error = true;
          error_msg = 'Product not found.';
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

    function doSave() {
      if (!sku.trim() || !name.trim() || !vendor_id || !size_id) return;
      is_saving = true;
      error_msg = '';

      var endpoint = is_create ? 'POST /catalog/products' : 'PATCH /catalog/products/:id';
      var params = {
        sku: sku.trim(),
        product_name: name.trim(),
        vendor_id: vendor_id,
        size_category_id: size_id,
        active_price_minor: price_minor ? parseInt(price_minor) : 0,
        product_status: product_status
      };
      if (!is_create) params.id = product_id;

      Data.apiStub(endpoint, params).then(function(res) {
        is_saving = false;
        if (res.status >= 200 && res.status < 300) {
          m.route.set('/admin/catalog/products');
        } else {
          error_msg = COPY.common.error.server;
        }
        if (typeof m !== 'undefined') m.redraw();
      }).catch(function() {
        is_saving = false;
        error_msg = COPY.common.error.network;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    function vendorSelect() {
      return m('select', {
        value: vendor_id,
        style: { width: '100%', padding: '14px 16px', borderRadius: '10px', border: '1.5px solid #DFE1E6', fontSize: '15px', color: '#172B4D', background: '#FAFBFC', outline: 'none', boxSizing: 'border-box' },
        onchange: function(e) { vendor_id = e.target.value; }
      }, [
        m('option', { value: '' }, 'Select vendor\u2026'),
        vendors.map(function(v) { return m('option', { value: v.vendor_id }, v.vendor_name); })
      ]);
    }

    function sizeSelect() {
      return m('select', {
        value: size_id,
        style: { width: '100%', padding: '14px 16px', borderRadius: '10px', border: '1.5px solid #DFE1E6', fontSize: '15px', color: '#172B4D', background: '#FAFBFC', outline: 'none', boxSizing: 'border-box' },
        onchange: function(e) { size_id = e.target.value; }
      }, [
        m('option', { value: '' }, 'Select size\u2026'),
        sizes.map(function(s) { return m('option', { value: s.size_category_id }, s.size_code + ' (' + s.size_weight_kg + 'KG)'); })
      ]);
    }

    return {
      oninit: initData,
      view: function() {
        var title = is_create ? COPY.admin.catalog.products.create : COPY.admin.catalog.products.edit;
        var header = m('div', { class: 'page-header' }, [
          backBtn('/admin/catalog/products'),
          m('div', { class: 'page-title' }, title)
        ]);

        if (is_loading) {
          return m(Layouts.DefaultMobileLayout, { header: header, body: m(Components.SkeletonLoader, { count: 4, type: 'line', visible: true }) });
        }

        var body = m('div', { class: 'vstack gap-lg' }, [
          error_msg ? m(Components.ErrorBanner, { message: error_msg, dismissable: true, ondismiss: function() { error_msg = ''; } }) : null,
          sectionCard(null, m('div', { class: 'vstack gap-md' }, [
            formField(COPY.admin.catalog.products.sku, sku, function(e) { sku = e.target.value; }, { required: true, placeholder: 'e.g. PROGAS-6' }),
            formField(COPY.admin.catalog.products.name, name, function(e) { name = e.target.value; }, { required: true, placeholder: 'e.g. ProGas 6KG' }),
            m('div', {}, [
              m('label', {
                style: { fontSize: '13px', fontWeight: '600', color: '#5E6C84', display: 'block', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.5px' }
              }, COPY.admin.catalog.products.vendor),
              vendorSelect()
            ]),
            m('div', {}, [
              m('label', {
                style: { fontSize: '13px', fontWeight: '600', color: '#5E6C84', display: 'block', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.5px' }
              }, COPY.admin.catalog.products.size),
              sizeSelect()
            ]),
            formField(COPY.admin.catalog.products.price, price_minor, function(e) { price_minor = e.target.value.replace(/[^0-9]/g, ''); }, { type: 'number', placeholder: 'e.g. 120000 (in cents)' })
          ]))
        ]);

        var footer = m('div', { class: 'sticky-footer' }, [
          m(Components.PrimaryBtn, {
            label: is_saving ? 'Saving\u2026' : COPY.common.save,
            enabled: !!sku.trim() && !!name.trim() && !!vendor_id && !!size_id && !is_saving,
            loading: is_saving,
            onclick: doSave
          })
        ]);

        return m(Layouts.DefaultMobileLayout, { header: header, body: body, footer: footer });
      }
    };
  }

  // ========================================================================
  // USER LOOKUP  (/admin/users)
  // ========================================================================
  function UserLookup() {
    var search_value = '';
    var user = null;
    var is_searching = false;
    var has_error = false;
    var error_msg = '';
    var not_found = false;

    function doSearch() {
      var val = search_value.trim();
      if (!val) return;
      is_searching = true;
      has_error = false;
      error_msg = '';
      not_found = false;
      user = null;

      Data.apiStub('GET /users/lookup', { user_id: val }).then(function(res) {
        is_searching = false;
        if (res.status === 200) {
          user = res.data;
          not_found = false;
        } else if (res.status === 404) {
          not_found = true;
        } else {
          has_error = true;
          error_msg = COPY.common.error.server;
        }
        if (typeof m !== 'undefined') m.redraw();
      }).catch(function() {
        is_searching = false;
        has_error = true;
        error_msg = COPY.common.error.network;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    return {
      view: function() {
        var header = pageTitle(COPY.admin.user.lookup.title);

        var body = m('div', { class: 'vstack gap-lg' }, [
          m('div', { class: 'hstack gap-sm' }, [
            m('input', {
              type: 'text',
              value: search_value,
              placeholder: COPY.admin.user.lookup.search,
              oninput: function(e) { search_value = e.target.value; not_found = false; user = null; },
              style: {
                flex: 1, padding: '14px 16px', borderRadius: '10px', border: '1.5px solid #DFE1E6',
                fontSize: '15px', outline: 'none', boxSizing: 'border-box', color: '#172B4D', background: '#FAFBFC'
              },
              onkeydown: function(e) { if (e.key === 'Enter') doSearch(); }
            }),
            m('button', {
              disabled: !search_value.trim() || is_searching,
              style: {
                padding: '14px 24px', borderRadius: '10px', border: 'none',
                background: (!search_value.trim() || is_searching) ? '#DFE1E6' : '#0052CC',
                color: (!search_value.trim() || is_searching) ? '#97A0AF' : '#fff',
                fontSize: '15px', fontWeight: '600', cursor: (!search_value.trim() || is_searching) ? 'default' : 'pointer'
              },
              onclick: doSearch
            }, is_searching ? '...' : COPY.common.search)
          ]),

          has_error ? m(Components.ErrorBanner, { message: error_msg, dismissable: true, ondismiss: function() { has_error = false; } }) : null,
          not_found ? m(Components.EmptyState, { icon: '\uD83D\uDC65', title: COPY.admin.user.lookup.not_found }) : null,

          user ? m('div', {
            class: 'card card-tap',
            style: { padding: '16px' },
            onclick: function() { m.route.set('/admin/users/' + user.user_id); }
          }, [
            m('div', { class: 'hstack items-center', style: { gap: '14px' } }, [
              m('div', {
                style: {
                  width: '48px', height: '48px', borderRadius: '50%',
                  background: 'linear-gradient(135deg, #6554C0, #8777D9)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: '#fff', fontSize: '20px', fontWeight: '700', flexShrink: '0'
                }
              }, (user.display_name || 'U').charAt(0).toUpperCase()),
              m('div', { class: 'vstack gap-xs', style: { flex: 1 } }, [
                m('div', { style: { fontSize: '16px', fontWeight: '600', color: '#172B4D' } }, user.display_name),
                m('div', { style: { fontSize: '13px', color: '#5E6C84' } }, user.phone),
                m('div', { style: { fontSize: '12px', color: '#97A0AF', fontFamily: 'monospace' } }, user.user_id)
              ]),
              m(Components.StatusBadge, { status: user.user_status || 'ACTIVE' }),
              m('span', { style: { color: '#97A0AF', fontSize: '18px' } }, '\u203A')
            ])
          ]) : null
        ]);

        return m(Layouts.DefaultMobileLayout, {
          header: header,
          body: body,
          footer: m(Layouts.TabShell)
        });
      }
    };
  }

  // ========================================================================
  // USER DETAIL  (/admin/users/:user_id)
  // ========================================================================
  function UserDetail() {
    var user = null;
    var permissions = [];
    var is_loading = true;
    var has_error = false;
    var error_msg = '';
    var user_id = '';

    function loadData() {
      user_id = m.route.param('user_id');
      is_loading = true;
      has_error = false;
      Data.apiStub('GET /users/:id', { id: user_id }).then(function(res) {
        if (res.status === 200) {
          user = res.data;
        } else {
          has_error = true;
          error_msg = 'User not found.';
        }
        if (has_error) {
          is_loading = false;
          if (typeof m !== 'undefined') m.redraw();
        }
        return Data.apiStub('GET /authorization/effective-permissions', { principal_user_id: user_id });
      }).then(function(permRes) {
        if (permRes.status === 200) {
          permissions = permRes.data.permissions || [];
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

    return {
      oninit: loadData,
      view: function() {
        var header = m('div', { class: 'page-header' }, [
          backBtn('/admin/users'),
          m('div', { class: 'page-title' }, COPY.admin.user.detail.title)
        ]);

        if (is_loading) {
          return m(Layouts.DefaultMobileLayout, { header: header, body: m(Components.SkeletonLoader, { count: 5, type: 'card', visible: true }) });
        }

        if (has_error || !user) {
          return m(Layouts.DefaultMobileLayout, {
            header: header,
            body: m(Components.ErrorBanner, { message: error_msg || 'Not found', retryAction: loadData, retryLabel: COPY.common.retry })
          });
        }

        var body = m('div', { class: 'vstack gap-lg' }, [
          sectionCard(null, m('div', { class: 'vstack' }, [
            m('div', { class: 'hstack items-center', style: { gap: '14px', marginBottom: '16px' } }, [
              m('div', {
                style: {
                  width: '56px', height: '56px', borderRadius: '50%',
                  background: 'linear-gradient(135deg, #6554C0, #8777D9)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: '#fff', fontSize: '22px', fontWeight: '700', flexShrink: '0'
                }
              }, (user.display_name || 'U').charAt(0).toUpperCase()),
              m('div', { class: 'vstack gap-xs' }, [
                m('div', { style: { fontSize: '18px', fontWeight: '700', color: '#172B4D' } }, user.display_name),
                m('div', { style: { fontSize: '14px', color: '#5E6C84' } }, user.phone),
                m(Components.StatusBadge, { status: user.user_status || 'ACTIVE' })
              ])
            ]),
            detailRow('User ID', user.user_id, { last: true })
          ])),

          sectionCard(COPY.admin.user.detail.permissions, [
            permissions.length === 0
              ? m('div', { style: { fontSize: '14px', color: '#97A0AF', textAlign: 'center', padding: '12px' } }, COPY.admin.user.detail.no_permissions)
              : permissions.map(function(perm) {
                  return m('div', {
                    key: perm.policy_id,
                    style: { padding: '8px 0', borderBottom: '1px solid #F4F5F7' }
                  }, [
                    m('div', { style: { fontSize: '14px', fontWeight: '500', color: '#172B4D' } }, perm.action_id),
                    m('div', { style: { fontSize: '12px', color: '#97A0AF', marginTop: '2px' } },
                      perm.resource_type + (perm.resource_id ? ' :: ' + perm.resource_id : '')
                    )
                  ]);
                })
          ]),

          m('div', { class: 'hstack gap-sm' }, [
            m('button', {
              style: {
                flex: 1, padding: '14px 0', borderRadius: '8px', border: '1px solid #0052CC',
                background: '#fff', color: '#0052CC', fontSize: '14px', fontWeight: '600', cursor: 'pointer'
              },
              onclick: function() { m.route.set('/admin/permissions/grant', { principal_user_id: user_id }); }
            }, COPY.admin.user.detail.grant),
            m('button', {
              style: {
                flex: 1, padding: '14px 0', borderRadius: '8px', border: 'none',
                background: '#0052CC', color: '#fff', fontSize: '14px', fontWeight: '600', cursor: 'pointer'
              },
              onclick: function() { m.route.set('/admin/users/' + user_id + '/permissions'); }
            }, 'View Effective'),
            m('button', {
              style: {
                flex: 1, padding: '14px 0', borderRadius: '8px', border: '1px solid #DE350B',
                background: '#fff', color: '#DE350B', fontSize: '14px', fontWeight: '600', cursor: 'pointer'
              },
              onclick: function() { m.route.set('/admin/users'); }
            }, 'Back')
          ])
        ]);

        return m(Layouts.DefaultMobileLayout, {
          header: header,
          body: body,
          footer: m(Layouts.TabShell)
        });
      }
    };
  }

  // ========================================================================
  // PERMISSION GRANTS  (/admin/permissions)
  // ========================================================================
  function PermissionGrants() {
    var grants = [];
    var is_loading = true;
    var has_error = false;
    var error_msg = '';
    var revoking_id = null;
    var dialog_open = false;
    var dialog_grant = null;

    function loadData() {
      is_loading = true;
      has_error = false;
      Data.apiStub('GET /authorization/grants').then(function(res) {
        if (res.status === 200) {
          grants = res.data.grants || [];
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

    function confirmRevoke(grant) {
      dialog_grant = grant;
      dialog_open = true;
    }

    function doRevoke() {
      if (!dialog_grant) return;
      var g = dialog_grant;
      dialog_open = false;
      revoking_id = g.policy_id;
      Data.apiStub('DELETE /authorization/grants/:id', { id: g.policy_id }).then(function(res) {
        revoking_id = null;
        if (res.status === 200) {
          grants = grants.filter(function(x) { return x.policy_id !== g.policy_id; });
        }
        if (typeof m !== 'undefined') m.redraw();
      }).catch(function() {
        revoking_id = null;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    return {
      oninit: loadData,
      view: function() {
        var header = pageTitle(COPY.admin.perm.grants.title);

        var body;
        if (is_loading) {
          body = m(Components.SkeletonLoader, { count: 5, type: 'card', visible: true });
        } else if (has_error) {
          body = m(Components.ErrorBanner, { message: error_msg, retryAction: loadData, retryLabel: COPY.common.retry });
        } else if (!grants.length) {
          body = m(Components.EmptyState, { icon: '\uD83D\uDD10', title: COPY.admin.perm.grants.empty, actionLabel: COPY.admin.perm.grant.title, actionFn: function() { m.route.set('/admin/permissions/grant'); } });
        } else {
          body = grants.map(function(g) {
            var isRevoking = revoking_id === g.policy_id;
            return m('div', {
              key: g.policy_id,
              class: 'card',
              style: { padding: '14px', opacity: isRevoking ? 0.5 : 1 }
            }, [
              m('div', { class: 'hstack justify-between items-start' }, [
                m('div', { class: 'vstack gap-xs', style: { flex: 1, minWidth: '0' } }, [
                  m('div', { style: { fontSize: '14px', fontWeight: '600', color: '#172B4D' } }, g.action_id),
                  m('div', { style: { fontSize: '12px', color: '#5E6C84' } }, g.resource_type + (g.resource_id ? ' :: ' + g.resource_id : '')),
                  m('div', { style: { fontSize: '12px', color: '#97A0AF', fontFamily: 'monospace' } }, 'Principal: ' + g.principal_user_id)
                ]),
                m('button', {
                  disabled: isRevoking,
                  style: {
                    padding: '6px 14px', borderRadius: '6px', border: '1px solid #DE350B',
                    background: '#fff', color: '#DE350B', fontSize: '13px', fontWeight: '600',
                    cursor: isRevoking ? 'default' : 'pointer', flexShrink: '0'
                  },
                  onclick: function(e) { e.stopPropagation(); confirmRevoke(g); }
                }, isRevoking ? '...' : COPY.admin.perm.grants.revoke)
              ])
            ]);
          });
        }

        var overlay = dialog_open ? m(Components.ConfirmationDialog, {
          open: true,
          title: COPY.admin.perm.grants.revoke,
          message: COPY.admin.perm.grants.revoke_confirm,
          confirmLabel: COPY.admin.perm.grants.revoke,
          cancelLabel: COPY.common.cancel,
          destructive: true,
          onConfirm: doRevoke,
          onCancel: function() { dialog_open = false; dialog_grant = null; }
        }) : null;

        return m(Layouts.DefaultMobileLayout, {
          header: header,
          body: body,
          footer: m(Layouts.TabShell),
          overlay: overlay
        });
      }
    };
  }

  // ========================================================================
  // GRANT PERMISSION  (/admin/permissions/grant)
  // ========================================================================
  function GrantPermission() {
    var principal_user_id = '';
    var action_id = '';
    var resource_type = '';
    var resource_id = '*';
    var is_saving = false;
    var error_msg = '';
    var success_msg = '';
    var is_success = false;

    var ACTION_OPTIONS = [
      'orders.create', 'orders.pool.read', 'orders.claim',
      'catalog.read', 'catalog.product.create', 'catalog.vendor.create',
      'inventory.read', 'cash.receipt.read', 'cash.report.create', 'cash.report.accept',
      'fulfillment.task.assign', 'fulfillment.task.pickup',
      'outlets.create', 'outlets.read',
      'identity.permission.grant', 'identity.permission.read'
    ];

    var RESOURCE_TYPES = ['Order', 'Catalog', 'Inventory', 'Cash', 'Outlet', 'Identity'];

    function doGrant() {
      if (!principal_user_id.trim() || !action_id || !resource_type) return;
      is_saving = true;
      error_msg = '';
      is_success = false;

      Data.apiStub('POST /authorization/grants', {
        principal_user_id: principal_user_id.trim(),
        action_id: action_id,
        resource_type: resource_type,
        resource_id: resource_id.trim() || '*'
      }).then(function(res) {
        is_saving = false;
        if (res.status === 201) {
          is_success = true;
          success_msg = 'Permission granted successfully.';
        } else {
          error_msg = COPY.common.error.server;
        }
        if (typeof m !== 'undefined') m.redraw();
      }).catch(function() {
        is_saving = false;
        error_msg = COPY.common.error.network;
        if (typeof m !== 'undefined') m.redraw();
      });
    }

    return {
      oninit: function() {
        var qp = m.route.param('principal_user_id');
        if (qp) principal_user_id = qp;
      },
      view: function() {
        var header = m('div', { class: 'page-header' }, [
          backBtn('/admin/permissions'),
          m('div', { class: 'page-title' }, COPY.admin.perm.grant.title)
        ]);

        if (is_success) {
          var successBody = m('div', { class: 'vstack gap-lg', style: { textAlign: 'center', paddingTop: '40px' } }, [
            m('div', { style: { fontSize: '48px', color: '#006644' } }, '\u2713'),
            m('div', { style: { fontSize: '18px', fontWeight: '700', color: '#172B4D' } }, success_msg),
            m('button', {
              style: { padding: '12px 24px', borderRadius: '8px', border: '1px solid #0052CC', background: '#fff', color: '#0052CC', fontSize: '14px', fontWeight: '600', cursor: 'pointer', marginTop: '16px' },
              onclick: function() { m.route.set('/admin/permissions'); }
            }, 'Back to Grants')
          ]);
          return m(Layouts.DefaultMobileLayout, { header: header, body: successBody });
        }

        var body = m('div', { class: 'vstack gap-lg' }, [
          error_msg ? m(Components.ErrorBanner, { message: error_msg, dismissable: true, ondismiss: function() { error_msg = ''; } }) : null,

          sectionCard(null, m('div', { class: 'vstack gap-md' }, [
            formField(COPY.admin.perm.grant.principal, principal_user_id, function(e) { principal_user_id = e.target.value; }, { required: true, placeholder: 'e.g. usr_001' }),

            m('div', {}, [
              m('label', { style: { fontSize: '13px', fontWeight: '600', color: '#5E6C84', display: 'block', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.5px' } }, COPY.admin.perm.grant.action),
              m('select', {
                value: action_id,
                style: { width: '100%', padding: '14px 16px', borderRadius: '10px', border: '1.5px solid #DFE1E6', fontSize: '15px', color: '#172B4D', background: '#FAFBFC', outline: 'none', boxSizing: 'border-box' },
                onchange: function(e) { action_id = e.target.value; }
              }, [
                m('option', { value: '' }, 'Select action\u2026'),
                ACTION_OPTIONS.map(function(a) { return m('option', { value: a }, a); })
              ])
            ]),

            m('div', {}, [
              m('label', { style: { fontSize: '13px', fontWeight: '600', color: '#5E6C84', display: 'block', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.5px' } }, COPY.admin.perm.grant.resource_type),
              m('select', {
                value: resource_type,
                style: { width: '100%', padding: '14px 16px', borderRadius: '10px', border: '1.5px solid #DFE1E6', fontSize: '15px', color: '#172B4D', background: '#FAFBFC', outline: 'none', boxSizing: 'border-box' },
                onchange: function(e) { resource_type = e.target.value; }
              }, [
                m('option', { value: '' }, 'Select resource type\u2026'),
                RESOURCE_TYPES.map(function(r) { return m('option', { value: r }, r); })
              ])
            ]),

            formField(COPY.admin.perm.grant.resource_id, resource_id, function(e) { resource_id = e.target.value; }, { placeholder: '*' })
          ]))
        ]);

        var footer = m('div', { class: 'sticky-footer' }, [
          m(Components.PrimaryBtn, {
            label: is_saving ? 'Granting\u2026' : COPY.admin.perm.grant.submit,
            enabled: !!principal_user_id.trim() && !!action_id && !!resource_type && !is_saving,
            loading: is_saving,
            onclick: doGrant
          })
        ]);

        return m(Layouts.DefaultMobileLayout, { header: header, body: body, footer: footer });
      }
    };
  }

  // ========================================================================
  // EFFECTIVE PERMISSIONS  (/admin/users/:user_id/permissions)
  // ========================================================================
  function EffectivePermissions() {
    var permissions = [];
    var user = null;
    var is_loading = true;
    var has_error = false;
    var error_msg = '';
    var user_id = '';

    function loadData() {
      user_id = m.route.param('user_id');
      is_loading = true;
      has_error = false;

      Data.apiStub('GET /users/:id', { id: user_id }).then(function(res) {
        if (res.status === 200) user = res.data;
        return Data.apiStub('GET /authorization/effective-permissions', { principal_user_id: user_id });
      }).then(function(permRes) {
        if (permRes && permRes.status === 200) {
          permissions = permRes.data.permissions || [];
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

    function grouped() {
      var map = {};
      permissions.forEach(function(p) {
        var key = p.resource_type || 'Other';
        if (!map[key]) map[key] = [];
        map[key].push(p);
      });
      return map;
    }

    return {
      oninit: loadData,
      view: function() {
        var backRoute = '/admin/users/' + user_id;
        var header = m('div', { class: 'page-header' }, [
          backBtn(backRoute),
          m('div', { class: 'page-title' }, COPY.admin.perm.effective.title)
        ]);

        if (is_loading) {
          return m(Layouts.DefaultMobileLayout, { header: header, body: m(Components.SkeletonLoader, { count: 5, type: 'card', visible: true }) });
        }

        if (has_error) {
          return m(Layouts.DefaultMobileLayout, {
            header: header,
            body: m(Components.ErrorBanner, { message: error_msg, retryAction: loadData, retryLabel: COPY.common.retry })
          });
        }

        var grp = grouped();
        var resourceTypes = Object.keys(grp).sort();

        var body;
        if (!resourceTypes.length) {
          body = m(Components.EmptyState, { icon: '\uD83D\uDD10', title: COPY.admin.perm.effective.empty });
        } else {
          body = resourceTypes.map(function(rt) {
            return sectionCard(rt, m('div', { class: 'vstack' },
              grp[rt].map(function(p) {
                return m('div', {
                  key: p.policy_id,
                  style: { padding: '8px 0', borderBottom: '1px solid #F4F5F7' }
                }, [
                  m('div', { style: { fontSize: '14px', fontWeight: '500', color: '#172B4D' } }, p.action_id),
                  m('div', { style: { fontSize: '12px', color: '#97A0AF', marginTop: '2px' } },
                    'Resource: ' + (p.resource_id || '*')
                  )
                ]);
              })
            ));
          });
        }

        var userLabel = user ? user.display_name || user_id : user_id;

        return m(Layouts.DefaultMobileLayout, {
          header: header,
          body: m('div', { class: 'vstack gap-lg' }, [
            m('div', { style: { fontSize: '13px', color: '#5E6C84', marginBottom: '-8px' } },
              'Showing permissions for: ' + userLabel
            )
          ].concat(body)),
          footer: m(Layouts.TabShell)
        });
      }
    };
  }

  return {
    OutletList: OutletList,
    OutletCreate: OutletCreate,
    OutletDetail: OutletDetail,
    CatalogVendors: CatalogVendors,
    CatalogVendorEdit: CatalogVendorEdit,
    CatalogProducts: CatalogProducts,
    CatalogProductEdit: CatalogProductEdit,
    UserLookup: UserLookup,
    UserDetail: UserDetail,
    PermissionGrants: PermissionGrants,
    GrantPermission: GrantPermission,
    EffectivePermissions: EffectivePermissions
  };
})();
