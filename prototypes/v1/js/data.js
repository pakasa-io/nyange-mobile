window.App = window.App || {};

window.App.Data = (function() {
  var COPY = window.App.COPY;

  function randomId() { return 'id_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9); }
  function now() { return new Date().toISOString(); }
  function daysAgo(n) { var d = new Date(); d.setDate(d.getDate() - n); return d.toISOString(); }

  function formatMoney(minor, currency) {
    currency = currency || 'KES';
    var val = (minor / 100).toFixed(2);
    if (currency === 'KES') return 'KES ' + Number(val).toLocaleString();
    if (currency === 'TZS') return 'TZS ' + Number(val).toLocaleString();
    return currency + ' ' + Number(val).toLocaleString();
  }

  function seedData() {
    if (localStorage.getItem('nyange_seeded')) return;

    var vendors = [
      { vendor_id: 'v_progas', vendor_name: 'ProGas', vendor_normalized_name: 'progas', vendor_status: 'ACTIVE' },
      { vendor_id: 'v_totalgas', vendor_name: 'TotalGas', vendor_normalized_name: 'totalgas', vendor_status: 'ACTIVE' },
      { vendor_id: 'v_kgas', vendor_name: 'K-Gas', vendor_normalized_name: 'kgas', vendor_status: 'ACTIVE' },
      { vendor_id: 'v_afrigas', vendor_name: 'Afrigas', vendor_normalized_name: 'afrigas', vendor_status: 'ACTIVE' },
      { vendor_id: 'v_mpishi', vendor_name: 'Mpishi Gas', vendor_normalized_name: 'mpishigas', vendor_status: 'INACTIVE' }
    ];

    var sizes = [
      { size_category_id: 'sz_3kg', size_code: '3KG', size_weight_kg: 3 },
      { size_category_id: 'sz_6kg', size_code: '6KG', size_weight_kg: 6 },
      { size_category_id: 'sz_12kg', size_code: '12KG', size_weight_kg: 12 },
      { size_category_id: 'sz_13kg', size_code: '13KG', size_weight_kg: 13 },
      { size_category_id: 'sz_20kg', size_code: '20KG', size_weight_kg: 20 }
    ];

    var products = [];
    var productConfigs = [
      { name: 'ProGas', vendor: 'v_progas', prices: { '3KG': 600, '6KG': 1200, '12KG': 2300 } },
      { name: 'TotalGas', vendor: 'v_totalgas', prices: { '6KG': 1250, '12KG': 2400, '13KG': 2600, '20KG': 3800 } },
      { name: 'K-Gas', vendor: 'v_kgas', prices: { '6KG': 1180, '12KG': 2250, '13KG': 2500, '20KG': 3700 } },
      { name: 'Afrigas', vendor: 'v_afrigas', prices: { '3KG': 580, '6KG': 1150, '12KG': 2200, '13KG': 2450 } }
    ];
    productConfigs.forEach(function(pc) {
      Object.keys(pc.prices).forEach(function(sz) {
        products.push({
          product_id: 'prod_' + pc.vendor + '_' + sz.toLowerCase(),
          product_name: pc.name + ' ' + sz,
          sku: pc.vendor.toUpperCase() + '-' + sz.replace('KG',''),
          vendor_id: pc.vendor,
          vendor_name: pc.name,
          size_category_id: 'sz_' + sz.toLowerCase(),
          size_code: sz,
          size_weight_kg: parseInt(sz),
          product_status: 'ACTIVE',
          active_price_minor: pc.prices[sz] * 100,
          currency: 'KES',
          price_display: formatMoney(pc.prices[sz] * 100, 'KES'),
          is_sellable: true
        });
      });
    });

    var outlets = [
      { outlet_id: 'out_001', outlet_code: 'NBO-001', outlet_name: 'Nyange CBD', outlet_phone: '+254 700 100 001', outlet_address_line1: 'Moi Avenue', outlet_city: 'Nairobi', outlet_region: 'Nairobi County', outlet_country_code: 'KE', outlet_status: 'ACTIVE' },
      { outlet_id: 'out_002', outlet_code: 'NBO-002', outlet_name: 'Nyange Westlands', outlet_phone: '+254 700 100 002', outlet_address_line1: 'Waiyaki Way', outlet_city: 'Nairobi', outlet_region: 'Nairobi County', outlet_country_code: 'KE', outlet_status: 'ACTIVE' },
      { outlet_id: 'out_003', outlet_code: 'NBO-003', outlet_name: 'Nyange Eastleigh', outlet_phone: '+254 700 100 003', outlet_address_line1: 'First Avenue', outlet_city: 'Nairobi', outlet_region: 'Nairobi County', outlet_country_code: 'KE', outlet_status: 'ACTIVE' },
      { outlet_id: 'out_004', outlet_code: 'MSA-001', outlet_name: 'Nyange Mombasa', outlet_phone: '+254 700 100 004', outlet_address_line1: 'Moi Avenue', outlet_city: 'Mombasa', outlet_region: 'Mombasa County', outlet_country_code: 'KE', outlet_status: 'DRAFT' },
      { outlet_id: 'out_005', outlet_code: 'NBO-004', outlet_name: 'Nyange Industrial Area', outlet_phone: '+254 700 100 005', outlet_address_line1: 'Lunga Lunga Road', outlet_city: 'Nairobi', outlet_region: 'Nairobi County', outlet_country_code: 'KE', outlet_status: 'SUSPENDED' }
    ];

    var orders = [
      { order_id: 'ord_001', order_no: 'NYG-001', order_status: 'PENDING', order_total_minor: 120000, order_currency: 'KES', payment_method: 'CASH_ON_DELIVERY', order_created_at: daysAgo(0), customer_note: 'Ring bell twice', delivery_locality: 'Kilimani', delivery_city: 'Nairobi', delivery_area_summary: 'Kilimani, Nairobi', delivery_full_address_visible: false, order_items: [{ product_name: 'ProGas 6KG', vendor_name: 'ProGas', size_code: '6KG', quantity: 2, unit_price_minor: 120000, line_total_minor: 240000 }] },
      { order_id: 'ord_002', order_no: 'NYG-002', order_status: 'PENDING', order_total_minor: 230000, order_currency: 'KES', payment_method: 'CASH_ON_DELIVERY', order_created_at: daysAgo(0), customer_note: null, delivery_locality: 'Westlands', delivery_city: 'Nairobi', delivery_area_summary: 'Westlands, Nairobi', delivery_full_address_visible: false, order_items: [{ product_name: 'TotalGas 12KG', vendor_name: 'TotalGas', size_code: '12KG', quantity: 1, unit_price_minor: 230000, line_total_minor: 230000 }] },
      { order_id: 'ord_003', order_no: 'NYG-003', order_status: 'PENDING', order_total_minor: 380000, order_currency: 'KES', payment_method: 'CASH_ON_DELIVERY', order_created_at: daysAgo(1), customer_note: 'Gate code #1234', delivery_locality: 'Karen', delivery_city: 'Nairobi', delivery_area_summary: 'Karen, Nairobi', delivery_full_address_visible: false, order_items: [{ product_name: 'TotalGas 20KG', vendor_name: 'TotalGas', size_code: '20KG', quantity: 1, unit_price_minor: 380000, line_total_minor: 380000 }] },
      { order_id: 'ord_004', order_no: 'NYG-004', order_status: 'CLAIMED', order_total_minor: 260000, order_currency: 'KES', payment_method: 'CASH_ON_DELIVERY', order_created_at: daysAgo(1), claimed_outlet_id: 'out_001', claimed_outlet_name: 'Nyange CBD', delivery_recipient_name: 'Jane Muthoni', delivery_address_line1: '123 Kimathi St', delivery_locality: 'CBD', delivery_city: 'Nairobi', delivery_area_summary: 'CBD, Nairobi', order_items: [{ product_name: 'K-Gas 13KG', vendor_name: 'K-Gas', size_code: '13KG', quantity: 1, unit_price_minor: 260000, line_total_minor: 260000 }] },
      { order_id: 'ord_005', order_no: 'NYG-005', order_status: 'READY_FOR_PICKUP', order_total_minor: 120000, order_currency: 'KES', payment_method: 'CASH_ON_DELIVERY', order_created_at: daysAgo(2), claimed_outlet_id: 'out_001', claimed_outlet_name: 'Nyange CBD', delivery_recipient_name: 'Peter Otieno', delivery_address_line1: '456 Ngong Rd', delivery_locality: 'Ngong Road', delivery_city: 'Nairobi', delivery_area_summary: 'Ngong Road, Nairobi', order_items: [{ product_name: 'ProGas 6KG', vendor_name: 'ProGas', size_code: '6KG', quantity: 1, unit_price_minor: 120000, line_total_minor: 120000 }] },
      { order_id: 'ord_006', order_no: 'NYG-006', order_status: 'OUT_FOR_DELIVERY', order_total_minor: 240000, order_currency: 'KES', payment_method: 'CASH_ON_DELIVERY', order_created_at: daysAgo(3), claimed_outlet_id: 'out_001', claimed_outlet_name: 'Nyange CBD', delivery_recipient_name: 'Sarah Wanjiku', delivery_address_line1: '789 Thika Rd', delivery_locality: 'Ruiru', delivery_city: 'Nairobi', delivery_area_summary: 'Ruiru, Nairobi', order_items: [{ product_name: 'TotalGas 12KG', vendor_name: 'TotalGas', size_code: '12KG', quantity: 1, unit_price_minor: 240000, line_total_minor: 240000 }] },
      { order_id: 'ord_007', order_no: 'NYG-007', order_status: 'DELIVERED', order_total_minor: 370000, order_currency: 'KES', payment_method: 'CASH_ON_DELIVERY', order_created_at: daysAgo(5), claimed_outlet_id: 'out_001', claimed_outlet_name: 'Nyange CBD', delivery_full_address_visible: true, order_items: [{ product_name: 'K-Gas 20KG', vendor_name: 'K-Gas', size_code: '20KG', quantity: 1, unit_price_minor: 370000, line_total_minor: 370000 }] },
      { order_id: 'ord_008', order_no: 'NYG-008', order_status: 'CUSTOMER_CANCELLED', order_total_minor: 220000, order_currency: 'KES', payment_method: 'CASH_ON_DELIVERY', order_created_at: daysAgo(4), order_items: [{ product_name: 'Afrigas 12KG', vendor_name: 'Afrigas', size_code: '12KG', quantity: 1, unit_price_minor: 220000, line_total_minor: 220000 }] }
    ];

    var notifications = [
      { id: 'notif_001', payload_type: 'ORDER_STATUS_CHANGE', payload_summary: 'Order NYG-007 has been delivered', payload_body: 'Your order NYG-007 (K-Gas 20KG) has been delivered. Thank you for your purchase!', is_read: false, created_at: daysAgo(0) },
      { id: 'notif_002', payload_type: 'ORDER_STATUS_CHANGE', payload_summary: 'Order NYG-005 is ready for pickup', payload_body: 'Your order NYG-005 (ProGas 6KG) is ready for delivery pickup.', is_read: false, created_at: daysAgo(1) },
      { id: 'notif_003', payload_type: 'ORDER_STATUS_CHANGE', payload_summary: 'Order NYG-004 has been claimed', payload_body: 'Your order NYG-004 (K-Gas 13KG) has been accepted by Nyange CBD.', is_read: true, created_at: daysAgo(2) },
      { id: 'notif_004', payload_type: 'SYSTEM', payload_summary: 'Welcome to Nyange Mobile', payload_body: 'Thank you for signing up! Browse products and place your first order.', is_read: true, created_at: daysAgo(7) }
    ];

    var tasks = [
      { task_id: 'task_001', task_status: 'READY_FOR_PICKUP', task_reference: 'T-001', outlet_id: 'out_001', outlet_name: 'Nyange CBD', order_id: 'ord_005', order_no: 'NYG-005', item_count: 1, currency: 'KES', total_minor: 120000, area_summary: 'Ngong Road, Nairobi', created_at: daysAgo(1) },
      { task_id: 'task_002', task_status: 'READY_FOR_PICKUP', task_reference: 'T-002', outlet_id: 'out_001', outlet_name: 'Nyange CBD', order_id: 'ord_004', order_no: 'NYG-004', item_count: 1, currency: 'KES', total_minor: 260000, area_summary: 'CBD, Nairobi', created_at: daysAgo(0) },
      { task_id: 'task_003', task_status: 'ASSIGNED', task_reference: 'T-003', outlet_id: 'out_002', outlet_name: 'Nyange Westlands', order_id: 'ord_006', order_no: 'NYG-006', item_count: 1, currency: 'KES', total_minor: 240000, area_summary: 'Ruiru, Nairobi', created_at: daysAgo(3), assigned_agent_name: 'You', assigned_at: daysAgo(3) }
    ];

    var inventory = [
      { lot_id: 'lot_001', vendor_id: 'v_progas', vendor_name: 'ProGas', size_code: '6KG', condition_state: 'FULL', quantity_on_hand: 25, quantity_reserved: 3, quantity_available: 22, lot_version: 1 },
      { lot_id: 'lot_002', vendor_id: 'v_progas', vendor_name: 'ProGas', size_code: '6KG', condition_state: 'EMPTY', quantity_on_hand: 10, quantity_reserved: 0, quantity_available: 10, lot_version: 1 },
      { lot_id: 'lot_003', vendor_id: 'v_totalgas', vendor_name: 'TotalGas', size_code: '12KG', condition_state: 'FULL', quantity_on_hand: 15, quantity_reserved: 2, quantity_available: 13, lot_version: 1 },
      { lot_id: 'lot_004', vendor_id: 'v_totalgas', vendor_name: 'TotalGas', size_code: '13KG', condition_state: 'FULL', quantity_on_hand: 8, quantity_reserved: 0, quantity_available: 8, lot_version: 1 },
      { lot_id: 'lot_005', vendor_id: 'v_kgas', vendor_name: 'K-Gas', size_code: '20KG', condition_state: 'FULL', quantity_on_hand: 12, quantity_reserved: 1, quantity_available: 11, lot_version: 1 },
      { lot_id: 'lot_006', vendor_id: 'v_kgas', vendor_name: 'K-Gas', size_code: '13KG', condition_state: 'FULL', quantity_on_hand: 20, quantity_reserved: 0, quantity_available: 20, lot_version: 1 },
      { lot_id: 'lot_007', vendor_id: 'v_afrigas', vendor_name: 'Afrigas', size_code: '6KG', condition_state: 'FULL', quantity_on_hand: 5, quantity_reserved: 0, quantity_available: 5, lot_version: 1 }
    ];

    var cashReceipts = [
      { receipt_id: 'rcpt_001', receipt_no: 'RCP-001', source_type: 'ONLINE_COD', source_id: 'ord_007', order_no: 'NYG-007', outlet_id: 'out_001', collected_by_name: 'You', amount_minor: 370000, currency: 'KES', status: 'RECORDED', created_at: daysAgo(5) },
      { receipt_id: 'rcpt_002', receipt_no: 'RCP-002', source_type: 'WALKIN_SALE', source_id: 'sale_001', order_no: null, outlet_id: 'out_001', collected_by_name: 'Outlet Staff', amount_minor: 120000, currency: 'KES', status: 'RECORDED', created_at: daysAgo(2) },
      { receipt_id: 'rcpt_003', receipt_no: 'RCP-003', source_type: 'ONLINE_COD', source_id: 'ord_006', order_no: 'NYG-006', outlet_id: 'out_001', collected_by_name: 'You', amount_minor: 240000, currency: 'KES', status: 'REPORTED', created_at: daysAgo(3) }
    ];

    var cashReports = [
      { report_id: 'rpt_001', report_no: 'RPT-001', agent_name: 'You', status: 'SUBMITTED', currency: 'KES', reported_total_minor: 240000, created_at: daysAgo(3), report_receipts: [{ receipt_no: 'RCP-003', order_no: 'NYG-006', amount: 240000 }] }
    ];

    var users = [
      { user_id: 'usr_001', cognito_sub: 'sub_001', display_name: 'Geoffrey', phone: '+254 712 345 678', phone_verified: true, user_status: 'ACTIVE', created_at: daysAgo(30) },
      { user_id: 'usr_002', cognito_sub: 'sub_002', display_name: 'Muthoni', phone: '+254 722 111 222', phone_verified: true, user_status: 'ACTIVE', created_at: daysAgo(20) },
      { user_id: 'usr_003', cognito_sub: 'sub_003', display_name: 'Outlet Staff', phone: '+254 733 333 444', phone_verified: true, user_status: 'ACTIVE', created_at: daysAgo(15) }
    ];

    var grants = [
      { policy_id: 'pol_001', principal_user_id: 'usr_001', action_id: 'orders.create', resource_type: 'Order', resource_id: '*', grant_status: 'ACTIVE', created_at: daysAgo(30) },
      { policy_id: 'pol_002', principal_user_id: 'usr_001', action_id: 'orders.pool.read', resource_type: 'Order', resource_id: '*', grant_status: 'ACTIVE', created_at: daysAgo(30) },
      { policy_id: 'pol_003', principal_user_id: 'usr_001', action_id: 'catalog.read', resource_type: 'Catalog', resource_id: '*', grant_status: 'ACTIVE', created_at: daysAgo(30) },
      { policy_id: 'pol_004', principal_user_id: 'usr_001', action_id: 'inventory.read', resource_type: 'Inventory', resource_id: '*', grant_status: 'ACTIVE', created_at: daysAgo(30) },
      { policy_id: 'pol_005', principal_user_id: 'usr_001', action_id: 'cash.receipt.read', resource_type: 'Cash', resource_id: '*', grant_status: 'ACTIVE', created_at: daysAgo(30) },
      { policy_id: 'pol_006', principal_user_id: 'usr_001', action_id: 'catalog.product.create', resource_type: 'Catalog', resource_id: '*', grant_status: 'ACTIVE', created_at: daysAgo(30) },
      { policy_id: 'pol_007', principal_user_id: 'usr_001', action_id: 'outlets.create', resource_type: 'Outlet', resource_id: '*', grant_status: 'ACTIVE', created_at: daysAgo(30) },
      { policy_id: 'pol_008', principal_user_id: 'usr_001', action_id: 'identity.permission.grant', resource_type: 'Identity', resource_id: '*', grant_status: 'ACTIVE', created_at: daysAgo(30) }
    ];

    localStorage.setItem('nyange_seeded', '1');
    localStorage.setItem('nyange_vendors', JSON.stringify(vendors));
    localStorage.setItem('nyange_sizes', JSON.stringify(sizes));
    localStorage.setItem('nyange_products', JSON.stringify(products));
    localStorage.setItem('nyange_outlets', JSON.stringify(outlets));
    localStorage.setItem('nyange_orders', JSON.stringify(orders));
    localStorage.setItem('nyange_notifications', JSON.stringify(notifications));
    localStorage.setItem('nyange_tasks', JSON.stringify(tasks));
    localStorage.setItem('nyange_inventory', JSON.stringify(inventory));
    localStorage.setItem('nyange_receipts', JSON.stringify(cashReceipts));
    localStorage.setItem('nyange_reports', JSON.stringify(cashReports));
    localStorage.setItem('nyange_users', JSON.stringify(users));
    localStorage.setItem('nyange_grants', JSON.stringify(grants));
  }

  function getStore(key) {
    try { return JSON.parse(localStorage.getItem('nyange_' + key) || '[]'); } catch(e) { return []; }
  }
  function setStore(key, val) {
    localStorage.setItem('nyange_' + key, JSON.stringify(val));
  }

  function delay(ms) { return new Promise(function(r) { setTimeout(r, ms || 300 + Math.random() * 500); }); }

  // Cart Store
  var CartStore = {
    getItems: function() { return getStore('cart'); },
    addItem: function(product, quantity) {
      var items = this.getItems();
      var idx = items.findIndex(function(i) { return i.product_id === product.product_id; });
      if (idx >= 0) {
        items[idx].quantity = Math.min(99, items[idx].quantity + (quantity || 1));
      } else {
        items.push({
          product_id: product.product_id,
          product_name: product.product_name,
          vendor_name: product.vendor_name,
          size_code: product.size_code,
          quantity: quantity || 1,
          unit_price_minor: product.active_price_minor,
          currency: product.currency || 'KES'
        });
      }
      setStore('cart', items);
    },
    updateItem: function(productId, quantity) {
      var items = this.getItems();
      var idx = items.findIndex(function(i) { return i.product_id === productId; });
      if (idx >= 0) {
        if (quantity <= 0) { items.splice(idx, 1); }
        else { items[idx].quantity = Math.min(99, quantity); }
        setStore('cart', items);
      }
    },
    removeItem: function(productId) {
      var items = this.getItems().filter(function(i) { return i.product_id !== productId; });
      setStore('cart', items);
    },
    clear: function() { setStore('cart', []); },
    getTotals: function() {
      var items = this.getItems();
      var total = 0;
      items.forEach(function(i) {
        i.line_total_minor = i.unit_price_minor * i.quantity;
        total += i.line_total_minor;
      });
      return { total: total, count: items.length, items: items };
    }
  };

  // API stub
  function apiStub(endpoint, params) {
    params = params || {};
    return delay().then(function() {
      // Simulate occasional errors
      if (Math.random() < 0.05) return { status: 500, error: 'server_error' };

      switch (endpoint) {
        case 'POST /auth/send-otp':
          return { status: 200, data: { session_id: randomId(), expires_at: new Date(Date.now()+600000).toISOString() } };
        case 'POST /auth/verify-otp':
          return { status: 200, data: { token: 'mock_token_' + randomId(), refresh_token: 'mock_refresh_' + randomId(), user_id: 'usr_001', expires_at: new Date(Date.now()+86400000).toISOString() } };
        case 'GET /me':
          return { status: 200, data: { user_id: 'usr_001', phone: '+254 712 345 678', display_name: 'Geoffrey', status: 'ACTIVE', created_at: daysAgo(30) } };
        case 'GET /authorization/effective-permissions':
          return { status: 200, data: { permissions: (params.principal_user_id ? getStore('grants').filter(function(g) { return g.principal_user_id === params.principal_user_id && g.grant_status === 'ACTIVE'; }) : getStore('grants').filter(function(g) { return g.grant_status === 'ACTIVE'; })) } };
        case 'GET /authorization/grants':
          return { status: 200, data: { grants: getStore('grants').filter(function(g) { return g.grant_status === 'ACTIVE'; }), next_cursor: null, has_next_page: false } };
        case 'GET /catalog/sizes':
          return { status: 200, data: getStore('sizes') };
        case 'GET /catalog/vendors':
          return { status: 200, data: getStore('vendors') };
        case 'GET /catalog/products':
          var prods = getStore('products');
          if (params.status) prods = prods.filter(function(p) { return p.product_status === params.status; });
          if (params.vendor_id) prods = prods.filter(function(p) { return p.vendor_id === params.vendor_id; });
          return { status: 200, data: { products: prods.slice(0, 20), next_cursor: null, has_next_page: false } };
        case 'GET /catalog/products/:id':
          var p = getStore('products').find(function(p) { return p.product_id === params.id; });
          return p ? { status: 200, data: p } : { status: 404, error: 'not_found' };
        case 'POST /orders':
          return { status: 201, data: { order_id: 'ord_new', order_no: 'NYG-0' + (10 + getStore('orders').length), order_placed_at: now() } };
        case 'GET /orders/my':
          return { status: 200, data: { orders: getStore('orders').filter(function(o) { return o.order_status !== 'PENDING' || true; }), next_cursor: null, has_next_page: false } };
        case 'GET /orders/:id':
          var o = getStore('orders').find(function(o) { return o.order_id === params.id; });
          return o ? { status: 200, data: o } : { status: 404, error: 'not_found' };
        case 'GET /orders/pending':
          return { status: 200, data: { orders: getStore('orders').filter(function(o) { return o.order_status === 'PENDING'; }), outlet_status: 'ACTIVE', next_cursor: null, has_next_page: false } };
        case 'POST /orders/:id/claim':
          return { status: 200, data: { success: true } };
        case 'POST /orders/:id/ready':
          return { status: 200, data: { success: true } };
        case 'POST /orders/:id/cancel':
          return { status: 200, data: { success: true } };
        case 'POST /orders/:id/claim/cancel':
          return { status: 200, data: { success: true } };
        case 'GET /outlets':
          return { status: 200, data: { outlets: getStore('outlets'), next_cursor: null, has_next_page: false } };
        case 'GET /outlets/:id':
          var out = getStore('outlets').find(function(o) { return o.outlet_id === params.id; });
          return out ? { status: 200, data: out } : { status: 404, error: 'not_found' };
        case 'POST /outlets':
          return { status: 201, data: { outlet_id: 'out_new' } };
        case 'GET /outlets/:id/inventory/lots':
          return { status: 200, data: { lots: getStore('inventory'), next_cursor: null, has_next_page: false } };
        case 'POST /outlets/:id/inventory/adjust':
          return { status: 201, data: { success: true } };
        case 'GET /outlets/:id/inventory/movements':
          var movs = [
            { entry_id: 'mv_001', timestamp: daysAgo(0), movement_type: 'SALE_ISSUE_FULL', movement_type_label: 'Sale (Full)', size_code: '6KG', vendor_name: 'ProGas', condition_state: 'FULL', quantity_delta: -2, source_module: 'Sales', source_type: 'WALKIN_SALE', source_ref: 'SALE-001', actor_user_name: 'Staff' },
            { entry_id: 'mv_002', timestamp: daysAgo(1), movement_type: 'ADJUSTMENT', movement_type_label: 'Adjustment', size_code: '12KG', vendor_name: 'TotalGas', condition_state: 'FULL', quantity_delta: 5, source_module: 'Inventory', source_type: 'ADJUSTMENT', source_ref: 'ADJ-001', actor_user_name: 'Staff' },
            { entry_id: 'mv_003', timestamp: daysAgo(2), movement_type: 'RESERVATION_CONSUME_FULL', movement_type_label: 'Reservation', size_code: '13KG', vendor_name: 'K-Gas', condition_state: 'FULL', quantity_delta: -1, source_module: 'Orders', source_type: 'ORDER', source_ref: 'NYG-004', actor_user_name: 'System' }
          ];
          return { status: 200, data: { movements: movs, next_cursor: null, has_next_page: false } };
        case 'GET /notifications/my':
          return { status: 200, data: { notifications: getStore('notifications'), unread_count: getStore('notifications').filter(function(n) { return !n.is_read; }).length, next_cursor: null, has_next_page: false } };
        case 'GET /notifications/:id':
          var n = getStore('notifications').find(function(n) { return n.id === params.id; });
          if (n) { n.is_read = true; setStore('notifications', getStore('notifications')); }
          return n ? { status: 200, data: n } : { status: 404, error: 'not_found' };
        case 'POST /notifications/:id/read':
          return { status: 200, data: { success: true } };
        case 'GET /delivery/ready-orders':
          return { status: 200, data: { tasks: getStore('tasks').filter(function(t) { return t.task_status === 'READY_FOR_PICKUP'; }), next_cursor: null, has_next_page: false } };
        case 'GET /delivery/tasks/my':
          return { status: 200, data: { tasks: getStore('tasks').filter(function(t) { return t.task_status === 'ASSIGNED' || t.task_status === 'PICKED_UP'; }), next_cursor: null, has_next_page: false } };
        case 'GET /delivery/tasks/:id':
          var t = getStore('tasks').find(function(t) { return t.task_id === params.id; });
          if (t) {
            var order = getStore('orders').find(function(o) { return o.order_id === t.order_id; });
            t.order = order || null;
            t.delivery_recipient_name = order ? order.delivery_recipient_name : null;
            t.delivery_address_line1 = order ? order.delivery_address_line1 : null;
            t.delivery_locality = order ? order.delivery_locality : null;
            t.delivery_city = order ? order.delivery_city : null;
            t.cod_amount_minor = order ? order.order_total_minor : 0;
          }
          return t ? { status: 200, data: t } : { status: 404, error: 'not_found' };
        case 'POST /delivery/tasks/:id/assign':
          return { status: 200, data: { success: true } };
        case 'POST /delivery/tasks/:id/pickup':
          return { status: 200, data: { success: true } };
        case 'POST /delivery/tasks/:id/deliver':
          return { status: 200, data: { success: true } };
        case 'POST /delivery/tasks/:id/fail':
          return { status: 200, data: { success: true } };
        case 'POST /delivery/tasks/:id/custody/reconcile':
          return { status: 200, data: { success: true } };
        case 'GET /cash/receipts':
          return { status: 200, data: { receipts: getStore('receipts'), next_cursor: null, has_next_page: false } };
        case 'GET /cash/receipts/:id':
          var r = getStore('receipts').find(function(r) { return r.receipt_id === params.id; });
          return r ? { status: 200, data: r } : { status: 404, error: 'not_found' };
        case 'GET /cash/ledger':
          var entries = [
            { entry_id: 'le_001', entry_type: 'WALKIN_CASH_IN', amount_minor: 120000, source_ref: 'SALE-001', receipt_no: 'RCP-002', created_at: daysAgo(2) },
            { entry_id: 'le_002', entry_type: 'COD_CASH_IN', amount_minor: 370000, source_ref: 'NYG-007', receipt_no: 'RCP-001', created_at: daysAgo(5) },
            { entry_id: 'le_003', entry_type: 'CASH_REPORT_AGENT_DEBIT', amount_minor: -240000, source_ref: 'RPT-001', receipt_no: null, created_at: daysAgo(3) }
          ];
          return { status: 200, data: { entries: entries, next_cursor: null, has_next_page: false } };
        case 'GET /delivery/cash-reports':
          return { status: 200, data: { reports: getStore('reports'), next_cursor: null, has_next_page: false } };
        case 'GET /delivery/cash-reports/:id':
          var rpt = getStore('reports').find(function(r) { return r.report_id === params.id; });
          return rpt ? { status: 200, data: rpt } : { status: 404, error: 'not_found' };
        case 'POST /delivery/cash-reports':
          return { status: 201, data: { report_id: 'rpt_new', report_no: 'RPT-00' + (2 + getStore('reports').length) } };
        case 'POST /delivery/cash-reports/:id/accept':
          return { status: 200, data: { variance_minor: 0, variance_reason_code: null, has_variance: false } };
        case 'GET /outlets/:id/walk-in-sales':
          return { status: 200, data: { sales: [{ sale_id: 'sale_001', sale_no: 'SALE-001', sale_total_minor: 120000, sale_currency: 'KES', sale_created_at: daysAgo(2) }], next_cursor: null, has_next_page: false } };
        case 'POST /outlets/:id/walk-in-sales':
          return { status: 201, data: { sale_id: 'sale_new', sale_no: 'SALE-00' + (2 + getStore('receipts').length), created_at: now() } };
        case 'GET /users/lookup':
          var u = getStore('users').find(function(u) { return u.user_id === params.user_id || u.cognito_sub === params.cognito_sub; });
          return u ? { status: 200, data: u } : { status: 404, error: 'not_found' };
        case 'GET /users/:id':
          var u2 = getStore('users').find(function(u) { return u.user_id === params.id; });
          return u2 ? { status: 200, data: u2 } : { status: 404, error: 'not_found' };
        case 'POST /authorization/grants':
          return { status: 201, data: { policy_id: 'pol_new' } };
        case 'DELETE /authorization/grants/:id':
          return { status: 200, data: { success: true } };
        case 'POST /catalog/vendors':
          return { status: 201, data: { vendor_id: 'v_new' } };
        case 'GET /catalog/vendors/:id':
          var v = getStore('vendors').find(function(v) { return v.vendor_id === params.id; });
          return v ? { status: 200, data: v } : { status: 404, error: 'not_found' };
        case 'PATCH /catalog/vendors/:id':
          return { status: 200, data: { success: true } };
        case 'POST /catalog/products':
          return { status: 201, data: { product_id: 'prod_new' } };
        case 'PATCH /catalog/products/:id':
          return { status: 200, data: { success: true } };
        case 'POST /catalog/products/:id/price':
          return { status: 200, data: { price_id: 'prc_new' } };
        default:
          return { status: 200, data: { success: true } };
      }
    });
  }

  seedData();

  return {
    seedData: seedData,
    getStore: getStore,
    setStore: setStore,
    formatMoney: formatMoney,
    CartStore: CartStore,
    apiStub: apiStub
  };
})();
