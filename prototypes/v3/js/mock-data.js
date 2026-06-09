// js/mock-data.js — Nyange v3 prototype mock data

const PRODUCTS = [
  { id:'PRD-001', sku:'TOT-6KG',  name:'Total Energies 6KG',  vendor:'Total Energies', size:'6KG',  price_minor:85000,  status:'ACTIVE'   },
  { id:'PRD-002', sku:'TOT-12KG', name:'Total Energies 12KG', vendor:'Total Energies', size:'12KG', price_minor:160000, status:'ACTIVE'   },
  { id:'PRD-003', sku:'AFG-12KG', name:'AfriGas 12KG',        vendor:'AfriGas',        size:'12KG', price_minor:155000, status:'ACTIVE'   },
  { id:'PRD-004', sku:'KEN-13KG', name:'Kenol 13KG',          vendor:'Kenol',          size:'13KG', price_minor:175000, status:'ACTIVE'   },
  { id:'PRD-005', sku:'PRO-20KG', name:'ProGas 20KG',         vendor:'ProGas',         size:'20KG', price_minor:320000, status:'ACTIVE'   },
  { id:'PRD-006', sku:'AFG-6KG',  name:'AfriGas 6KG',         vendor:'AfriGas',        size:'6KG',  price_minor:82000,  status:'INACTIVE' },
];

const VENDORS = [
  { id:'VND-001', name:'Total Energies', contact_email:'ke@totalenergies.com', status:'ACTIVE' },
  { id:'VND-002', name:'AfriGas',        contact_email:'info@afrigas.co.ke',   status:'ACTIVE' },
  { id:'VND-003', name:'Kenol',          contact_email:'trade@kenol.co.ke',    status:'ACTIVE' },
  { id:'VND-004', name:'ProGas',         contact_email:'sales@progas.co.ke',   status:'ACTIVE' },
  { id:'VND-005', name:'OrmaGas',        contact_email:'info@ormagas.co.ke',   status:'INACTIVE' },
];

const OUTLETS = [
  { id:'OUTLET-001', name:'Westlands Depot',    region:'Nairobi',  status:'ACTIVE'    },
  { id:'OUTLET-002', name:'Kilimani Branch',    region:'Nairobi',  status:'ACTIVE'    },
  { id:'OUTLET-003', name:'Mombasa Road Store', region:'Nairobi',  status:'SUSPENDED' },
];

const ORDERS = [
  { id:'ORD-1001', customer_name:'Amina Ochieng',   phone:'+254711001001', status:'PENDING',  items:[{product_id:'PRD-001',qty:2}], total_minor:170000, address:'Westlands, Nairobi', created_at:'2026-06-08T08:15:00Z' },
  { id:'ORD-1002', customer_name:'James Kariuki',   phone:'+254722002002', status:'CLAIMED',  items:[{product_id:'PRD-002',qty:1}], total_minor:160000, address:'Kilimani, Nairobi',  created_at:'2026-06-08T09:00:00Z' },
  { id:'ORD-1003', customer_name:'Fatuma Hassan',   phone:'+254733003003', status:'READY_FOR_PICKUP', items:[{product_id:'PRD-003',qty:3}], total_minor:465000, address:'Parklands, Nairobi', created_at:'2026-06-08T07:30:00Z' },
  { id:'ORD-1004', customer_name:'Peter Mutua',     phone:'+254744004004', status:'DELIVERED', items:[{product_id:'PRD-004',qty:1}], total_minor:175000, address:'South B, Nairobi',   created_at:'2026-06-07T14:00:00Z' },
];

const TASKS = [
  { id:'TASK-001', order_id:'ORD-1003', customer_name:'Fatuma Hassan', address:'Parklands, Nairobi', phone:'+254733003003', status:'READY_FOR_PICKUP', assigned_agent_id:'USER-002', items:[{name:'AfriGas 12KG', qty:3}], cash_to_collect_minor:465000, empties_to_return:2, created_at:'2026-06-08T07:30:00Z' },
  { id:'TASK-002', order_id:'ORD-1005', customer_name:'Grace Wanjiru', address:'Karen, Nairobi',     phone:'+254755005005', status:'ASSIGNED',          assigned_agent_id:'USER-002', items:[{name:'ProGas 20KG', qty:1}],  cash_to_collect_minor:320000, empties_to_return:1, created_at:'2026-06-08T10:00:00Z' },
];

const INVENTORY = [
  { outlet_id:'OUTLET-001', vendor:'Total Energies', size:'6KG',  full:24, empty:8  },
  { outlet_id:'OUTLET-001', vendor:'Total Energies', size:'12KG', full:12, empty:4  },
  { outlet_id:'OUTLET-001', vendor:'AfriGas',        size:'12KG', full:18, empty:6  },
  { outlet_id:'OUTLET-001', vendor:'Kenol',          size:'13KG', full:6,  empty:2  },
  { outlet_id:'OUTLET-001', vendor:'ProGas',         size:'20KG', full:4,  empty:1  },
];

const CASH_REPORTS = [
  { id:'RPT-001', agent_id:'USER-002', agent_name:'David Kamau', outlet_id:'OUTLET-001', amount_minor:935000, status:'SUBMITTED', submitted_at:'2026-06-07T18:00:00Z', accepted_at:null, notes:'End of day report' },
  { id:'RPT-002', agent_id:'USER-002', agent_name:'David Kamau', outlet_id:'OUTLET-001', amount_minor:480000, status:'ACCEPTED',  submitted_at:'2026-06-06T17:30:00Z', accepted_at:'2026-06-06T19:00:00Z', notes:'' },
];

const CASH_RECEIPTS = [
  { id:'RCP-001', type:'ORDER_COLLECTION', order_id:'ORD-1004', amount_minor:175000, collected_by:'USER-002', outlet_id:'OUTLET-001', created_at:'2026-06-07T14:30:00Z' },
  { id:'RCP-002', type:'WALKIN_SALE',      order_id:null,        amount_minor:85000,  collected_by:'USER-003', outlet_id:'OUTLET-001', created_at:'2026-06-07T11:00:00Z' },
];

const NOTIFICATIONS = [
  { id:'NOTIF-001', type:'ORDER_STATUS', title:'Order Ready for Pickup', body:'ORD-1003 is ready. 3× AfriGas 12KG awaiting collection.', read:false, created_at:'2026-06-08T09:45:00Z' },
  { id:'NOTIF-002', type:'CASH_REPORT',  title:'Cash Report Accepted',   body:'Your report RPT-002 of KES 4,800.00 was accepted.',         read:false, created_at:'2026-06-06T19:05:00Z' },
  { id:'NOTIF-003', type:'SYSTEM',       title:'App Updated',            body:'Nyange v2.0 is live. New cash reconciliation features.',    read:true,  created_at:'2026-06-05T08:00:00Z' },
];

const USERS = [
  { id:'USER-001', display_name:'Amina Ochieng',  phone:'+254711001001', status:'ACTIVE' },
  { id:'USER-002', display_name:'David Kamau',    phone:'+254722002002', status:'ACTIVE' },
  { id:'USER-003', display_name:'Grace Wanjiru',  phone:'+254755005005', status:'ACTIVE' },
  { id:'USER-004', display_name:'James Kariuki',  phone:'+254733004004', status:'INACTIVE' },
];

// Grant presets
const GRANT_PRESETS = {
  customer:     ['orders.create', 'notifications.read', 'notifications.mark_read', 'identity.me.read'],
  operator:     ['orders.pool.read','orders.claim','orders.mark_ready','orders.claim.cancel',
                 'inventory.read','inventory.adjust','inventory.movement.read',
                 'cash.walkin_sale.create','cash.receipt.read','cash.ledger.read','notifications.read'],
  delivery:     ['fulfillment.ready.read','fulfillment.task.assign','fulfillment.task.pickup',
                 'fulfillment.task.deliver','fulfillment.task.fail','fulfillment.task.read',
                 'cash.report.submit','notifications.read'],
  cash_super:   ['cash.report.accept','cash.receipt.read','cash.ledger.read',
                 'fulfillment.custody.reconcile','notifications.read'],
  catalog_admin:['catalog.vendor.create','catalog.vendor.update','catalog.product.create',
                 'catalog.product.update','catalog.price.update','notifications.read'],
  outlet_admin: ['outlets.create','outlets.update','outlets.activate','outlets.suspend',
                 'outlets.close','outlets.read','notifications.read'],
  perm_admin:   ['identity.permission.grant','identity.permission.revoke',
                 'identity.permission.read','identity.user.read','notifications.read'],
};

// Helper: format minor units to KES display
function formatKES(amount_minor) {
  return 'KES ' + (amount_minor / 100).toFixed(2);
}

// Helper: get product by ID
function getProduct(id) {
  return PRODUCTS.find(p => p.id === id);
}

// Helper: get status badge class
function statusBadgeClass(status) {
  const map = {
    'PENDING':'badge-warning','SUBMITTED':'badge-warning',
    'CLAIMED':'badge-primary','ASSIGNED':'badge-primary','ACTIVE':'badge-primary',
    'READY_FOR_PICKUP':'badge-success','READY':'badge-success',
    'OUT_FOR_DELIVERY':'badge-info','PICKED_UP':'badge-info',
    'DELIVERED':'badge-success','ACCEPTED':'badge-success',
    'CUSTOMER_CANCELLED':'badge-error','REVOKED':'badge-error','FAILED':'badge-error','DELIVERY_FAILED':'badge-error',
    'DRAFT':'badge-neutral','SUSPENDED':'badge-neutral','INACTIVE':'badge-neutral','CLOSED':'badge-error',
  };
  return map[status] || 'badge-neutral';
}

// Place all in global scope
window.PRODUCTS = PRODUCTS;
window.VENDORS = VENDORS;
window.OUTLETS = OUTLETS;
window.ORDERS = ORDERS;
window.TASKS = TASKS;
window.INVENTORY = INVENTORY;
window.CASH_REPORTS = CASH_REPORTS;
window.CASH_RECEIPTS = CASH_RECEIPTS;
window.NOTIFICATIONS = NOTIFICATIONS;
window.USERS = USERS;
window.GRANT_PRESETS = GRANT_PRESETS;
window.formatKES = formatKES;
window.getProduct = getProduct;
window.statusBadgeClass = statusBadgeClass;
