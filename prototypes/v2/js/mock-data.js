var MockData = (function() {

  var PRODUCTS = [
    { id:'PRD-001', sku:'TOT-6KG',  name:'Total Energies 6KG',  vendor:'Total Energies', size:'6KG',  price_minor:85000,  status:'ACTIVE', vendor_id:'VND-001' },
    { id:'PRD-002', sku:'TOT-12KG', name:'Total Energies 12KG', vendor:'Total Energies', size:'12KG', price_minor:160000, status:'ACTIVE', vendor_id:'VND-001' },
    { id:'PRD-003', sku:'AFG-12KG', name:'AfriGas 12KG',        vendor:'AfriGas',        size:'12KG', price_minor:155000, status:'ACTIVE', vendor_id:'VND-002' },
    { id:'PRD-004', sku:'KEN-13KG', name:'Kenol 13KG',          vendor:'Kenol',          size:'13KG', price_minor:175000, status:'ACTIVE', vendor_id:'VND-003' },
    { id:'PRD-005', sku:'PRO-20KG', name:'ProGas 20KG',         vendor:'ProGas',         size:'20KG', price_minor:320000, status:'ACTIVE', vendor_id:'VND-004' },
    { id:'PRD-006', sku:'AFG-6KG',  name:'AfriGas 6KG',         vendor:'AfriGas',        size:'6KG',  price_minor:82000,  status:'INACTIVE', vendor_id:'VND-002' },
  ];

  var VENDORS = [
    { id:'VND-001', name:'Total Energies', contact_email:'ke@totalenergies.com', status:'ACTIVE' },
    { id:'VND-002', name:'AfriGas',        contact_email:'info@afrigas.co.ke',   status:'ACTIVE' },
    { id:'VND-003', name:'Kenol',          contact_email:'trade@kenol.co.ke',    status:'ACTIVE' },
    { id:'VND-004', name:'ProGas',         contact_email:'sales@progas.co.ke',   status:'ACTIVE' },
    { id:'VND-005', name:'OrmaGas',        contact_email:'info@ormagas.co.ke',   status:'INACTIVE' },
  ];

  var OUTLETS = [
    { id:'OUTLET-001', name:'Westlands Depot',    code:'WEST-01', region:'Nairobi', city:'Nairobi', status:'ACTIVE', phone:'+254700001001', address:'Waiyaki Way, Westlands' },
    { id:'OUTLET-002', name:'Kilimani Branch',    code:'KILI-01', region:'Nairobi', city:'Nairobi', status:'ACTIVE', phone:'+254700002002', address:'Argwings Kodhek Road, Kilimani' },
    { id:'OUTLET-003', name:'Mombasa Road Store', code:'MOMB-01', region:'Nairobi', city:'Nairobi', status:'SUSPENDED', phone:'+254700003003', address:'Mombasa Road, Industrial Area' },
    { id:'OUTLET-004', name:'Kisumu Branch',      code:'KISU-01', region:'Kisumu',  city:'Kisumu',  status:'DRAFT', phone:'', address:'' },
  ];

  var ORDERS = [
    { id:'ORD-1001', order_no:'NYG-001', customer_name:'Amina Ochieng', phone:'+254711001001', status:'PENDING', items:[{product_id:'PRD-001',name:'Total Energies 6KG',vendor:'Total Energies',size:'6KG',qty:2,unit_price_minor:85000}], total_minor:170000, address:'Westlands, Nairobi', locality:'Westlands', city:'Nairobi', created_at:'2026-06-08T08:15:00Z' },
    { id:'ORD-1002', order_no:'NYG-002', customer_name:'James Kariuki', phone:'+254722002002', status:'CLAIMED', items:[{product_id:'PRD-002',name:'Total Energies 12KG',vendor:'Total Energies',size:'12KG',qty:1,unit_price_minor:160000}], total_minor:160000, address:'Kilimani, Nairobi', locality:'Kilimani', city:'Nairobi', created_at:'2026-06-08T09:00:00Z' },
    { id:'ORD-1003', order_no:'NYG-003', customer_name:'Fatuma Hassan', phone:'+254733003003', status:'READY_FOR_PICKUP', items:[{product_id:'PRD-003',name:'AfriGas 12KG',vendor:'AfriGas',size:'12KG',qty:3,unit_price_minor:155000}], total_minor:465000, address:'Parklands, Nairobi', locality:'Parklands', city:'Nairobi', created_at:'2026-06-08T07:30:00Z' },
    { id:'ORD-1004', order_no:'NYG-004', customer_name:'Peter Mutua', phone:'+254744004004', status:'DELIVERED', items:[{product_id:'PRD-004',name:'Kenol 13KG',vendor:'Kenol',size:'13KG',qty:1,unit_price_minor:175000}], total_minor:175000, address:'South B, Nairobi', locality:'South B', city:'Nairobi', created_at:'2026-06-07T14:00:00Z' },
    { id:'ORD-1005', order_no:'NYG-005', customer_name:'Grace Wanjiru', phone:'+254755005005', status:'PENDING', items:[{product_id:'PRD-005',name:'ProGas 20KG',vendor:'ProGas',size:'20KG',qty:1,unit_price_minor:320000}], total_minor:320000, address:'Karen, Nairobi', locality:'Karen', city:'Nairobi', created_at:'2026-06-08T10:00:00Z' },
    { id:'ORD-1006', order_no:'NYG-006', customer_name:'Musa Otieno', phone:'+254766006006', status:'CLAIMED', items:[{product_id:'PRD-001',name:'Total Energies 6KG',vendor:'Total Energies',size:'6KG',qty:1,unit_price_minor:85000}], total_minor:85000, address:'Kibera, Nairobi', locality:'Kibera', city:'Nairobi', created_at:'2026-06-08T06:00:00Z' },
  ];

  var TASKS = [
    { id:'TASK-001', order_id:'ORD-1003', order_no:'NYG-003', customer_name:'Fatuma Hassan', address:'Parklands, Nairobi', locality:'Parklands', city:'Nairobi', phone:'+254733003003', status:'READY_FOR_PICKUP', assigned_agent_id:null, items:[{name:'AfriGas 12KG',size:'12KG',qty:3}], cash_to_collect_minor:465000, empties_to_return:2, created_at:'2026-06-08T07:30:00Z', outlet_id:'OUTLET-001' },
    { id:'TASK-002', order_id:'ORD-1005', order_no:'NYG-005', customer_name:'Grace Wanjiru', address:'Karen, Nairobi',     locality:'Karen', city:'Nairobi',     phone:'+254755005005', status:'ASSIGNED', assigned_agent_id:'USER-002', items:[{name:'ProGas 20KG',size:'20KG',qty:1}],  cash_to_collect_minor:320000, empties_to_return:1, created_at:'2026-06-08T10:00:00Z', outlet_id:'OUTLET-001' },
    { id:'TASK-003', order_id:'ORD-1004', order_no:'NYG-004', customer_name:'Peter Mutua',   address:'South B, Nairobi',   locality:'South B', city:'Nairobi',     phone:'+254744004004', status:'PICKED_UP',    assigned_agent_id:'USER-002', items:[{name:'Kenol 13KG',size:'13KG',qty:1}],  cash_to_collect_minor:175000, empties_to_return:1, created_at:'2026-06-07T14:00:00Z', outlet_id:'OUTLET-001' },
  ];

  var INVENTORY = [
    { outlet_id:'OUTLET-001', vendor:'Total Energies', vendor_id:'VND-001', size:'6KG',  condition:'FULL',  quantity_on_hand:24, quantity_reserved:4,  quantity_available:20 },
    { outlet_id:'OUTLET-001', vendor:'Total Energies', vendor_id:'VND-001', size:'12KG', condition:'FULL',  quantity_on_hand:12, quantity_reserved:2,  quantity_available:10 },
    { outlet_id:'OUTLET-001', vendor:'AfriGas',        vendor_id:'VND-002', size:'12KG', condition:'FULL',  quantity_on_hand:18, quantity_reserved:0,  quantity_available:18 },
    { outlet_id:'OUTLET-001', vendor:'Kenol',          vendor_id:'VND-003', size:'13KG', condition:'FULL',  quantity_on_hand:6,  quantity_reserved:1,  quantity_available:5 },
    { outlet_id:'OUTLET-001', vendor:'ProGas',         vendor_id:'VND-004', size:'20KG', condition:'FULL',  quantity_on_hand:4,  quantity_reserved:1,  quantity_available:3 },
    { outlet_id:'OUTLET-001', vendor:'Total Energies', vendor_id:'VND-001', size:'6KG',  condition:'EMPTY', quantity_on_hand:8,  quantity_reserved:0,  quantity_available:8 },
    { outlet_id:'OUTLET-001', vendor:'Total Energies', vendor_id:'VND-001', size:'12KG', condition:'EMPTY', quantity_on_hand:4,  quantity_reserved:0,  quantity_available:4 },
    { outlet_id:'OUTLET-001', vendor:'AfriGas',        vendor_id:'VND-002', size:'12KG', condition:'EMPTY', quantity_on_hand:6,  quantity_reserved:0,  quantity_available:6 },
  ];

  var MOVEMENTS = [
    { id:'MOV-001', movement_type:'ADJUSTMENT', vendor:'Total Energies', size:'6KG', condition:'FULL', quantity_delta:24, created_at:'2026-06-01T08:00:00Z' },
    { id:'MOV-002', movement_type:'ADJUSTMENT', vendor:'AfriGas', size:'12KG', condition:'FULL', quantity_delta:18, created_at:'2026-06-01T08:01:00Z' },
    { id:'MOV-003', movement_type:'RESERVATION', vendor:'Total Energies', size:'6KG', condition:'FULL', quantity_delta:-4, created_at:'2026-06-08T08:15:00Z' },
    { id:'MOV-004', movement_type:'RESERVATION', vendor:'Total Energies', size:'12KG', condition:'FULL', quantity_delta:-2, created_at:'2026-06-08T09:00:00Z' },
  ];

  var CASH_RECEIPTS = [
    { id:'RCP-001', receipt_no:'RCP-001', type:'ORDER_COLLECTION', source_type:'ONLINE_COD', order_id:'ORD-1004', amount_minor:175000, status:'RECORDED', collected_by_agent_id:'USER-002', outlet_id:'OUTLET-001', created_at:'2026-06-07T14:30:00Z' },
    { id:'RCP-002', receipt_no:'RCP-002', type:'WALKIN_SALE', source_type:'WALKIN_SALE', order_id:null, amount_minor:85000, status:'RECORDED', collected_by_agent_id:'USER-003', outlet_id:'OUTLET-001', created_at:'2026-06-07T11:00:00Z' },
    { id:'RCP-003', receipt_no:'RCP-003', type:'ORDER_COLLECTION', source_type:'ONLINE_COD', order_id:'ORD-1006', amount_minor:85000, status:'RECORDED', collected_by_agent_id:'USER-002', outlet_id:'OUTLET-001', created_at:'2026-06-07T15:00:00Z' },
  ];

  var CASH_REPORTS = [
    { id:'RPT-001', report_no:'RPT-001', agent_user_id:'USER-002', agent_name:'David Kamau', outlet_id:'OUTLET-001', reported_total_minor:935000, status:'SUBMITTED', created_at:'2026-06-07T18:00:00Z', receipts: ['RCP-001','RCP-003'] },
    { id:'RPT-002', report_no:'RPT-002', agent_user_id:'USER-002', agent_name:'David Kamau', outlet_id:'OUTLET-001', reported_total_minor:480000, status:'ACCEPTED',  created_at:'2026-06-06T17:30:00Z', receipts: [] },
  ];

  var LEDGER_ENTRIES = [
    { id:'LED-001', entry_type:'COD_COLLECTION', amount_delta_minor:175000, cash_receipt_id:'RCP-001', owner_type:'Agent', owner_id:'USER-002', created_at:'2026-06-07T14:30:00Z' },
    { id:'LED-002', entry_type:'WALKIN_CASH_IN', amount_delta_minor:85000, cash_receipt_id:'RCP-002', owner_type:'Outlet', owner_id:'OUTLET-001', created_at:'2026-06-07T11:00:00Z' },
    { id:'LED-003', entry_type:'REPORTED_TO_HOUSE', amount_delta_minor:-935000, cash_receipt_id:null, owner_type:'Agent', owner_id:'USER-002', created_at:'2026-06-07T18:00:00Z' },
  ];

  var NOTIFICATIONS = [
    { id:'NOTIF-001', type:'ORDER_STATUS', title:'Order Ready for Pickup', body:'ORD-1003 is ready. 3x AfriGas 12KG awaiting collection.', read:false, created_at:'2026-06-08T09:45:00Z' },
    { id:'NOTIF-002', type:'CASH_REPORT',  title:'Cash Report Accepted',   body:'Your report RPT-002 of KES 4,800.00 was accepted.',         read:false, created_at:'2026-06-06T19:05:00Z' },
    { id:'NOTIF-003', type:'SYSTEM',       title:'App Updated',            body:'Nyange v2.0 is live. New cash reconciliation features.',    read:true,  created_at:'2026-06-05T08:00:00Z' },
    { id:'NOTIF-004', type:'ORDER_STATUS', title:'New Order Available',    body:'ORD-1005 needs a delivery. ProGas 20KG to Karen.',          read:false, created_at:'2026-06-08T10:01:00Z' },
  ];

  var USERS = [
    { id:'USER-001', display_name:'Amina Ochieng', phone:'+254711001001', status:'ACTIVE' },
    { id:'USER-002', display_name:'David Kamau',   phone:'+254722002002', status:'ACTIVE' },
    { id:'USER-003', display_name:'Grace Wanjiru', phone:'+254755005005', status:'ACTIVE' },
    { id:'USER-004', display_name:'James Kariuki', phone:'+254733004004', status:'INACTIVE' },
  ];

  var WALKIN_SALES = [
    { id:'SALE-001', sale_no:'WIS-001', items:[{product_id:'PRD-001',name:'Total Energies 6KG',qty:1,unit_price_minor:85000}], total_minor:85000, cash_received_minor:85000, outlet_id:'OUTLET-001', status:'COMPLETED', created_at:'2026-06-07T11:00:00Z' },
    { id:'SALE-002', sale_no:'WIS-002', items:[{product_id:'PRD-003',name:'AfriGas 12KG',qty:2,unit_price_minor:155000}], total_minor:310000, cash_received_minor:310000, outlet_id:'OUTLET-001', status:'COMPLETED', created_at:'2026-06-06T14:00:00Z' },
  ];

  var GRANTS = [
    { policy_id:'POL-001', principal_user_id:'USER-001', action_id:'orders.create', resource_type:'System', resource_id:'orders', status:'ACTIVE' },
    { policy_id:'POL-002', principal_user_id:'USER-002', action_id:'orders.pool.read', resource_type:'System', resource_id:'orders', status:'ACTIVE' },
    { policy_id:'POL-003', principal_user_id:'USER-002', action_id:'inventory.read', resource_type:'System', resource_id:'inventory', status:'ACTIVE' },
    { policy_id:'POL-004', principal_user_id:'USER-002', action_id:'fulfillment.ready.read', resource_type:'System', resource_id:'fulfillment', status:'ACTIVE' },
    { policy_id:'POL-005', principal_user_id:'USER-003', action_id:'cash.report.submit', resource_type:'System', resource_id:'cash', status:'ACTIVE' },
  ];

  return {
    PRODUCTS: PRODUCTS,
    VENDORS: VENDORS,
    OUTLETS: OUTLETS,
    ORDERS: ORDERS,
    TASKS: TASKS,
    INVENTORY: INVENTORY,
    MOVEMENTS: MOVEMENTS,
    CASH_RECEIPTS: CASH_RECEIPTS,
    CASH_REPORTS: CASH_REPORTS,
    LEDGER_ENTRIES: LEDGER_ENTRIES,
    NOTIFICATIONS: NOTIFICATIONS,
    USERS: USERS,
    WALKIN_SALES: WALKIN_SALES,
    GRANTS: GRANTS,
    SIZES: [
      { id:'SIZE-6KG',  label:'6KG',  code:'6KG' },
      { id:'SIZE-12KG', label:'12KG', code:'12KG' },
      { id:'SIZE-13KG', label:'13KG', code:'13KG' },
      { id:'SIZE-20KG', label:'20KG', code:'20KG' },
    ]
  };
})();
