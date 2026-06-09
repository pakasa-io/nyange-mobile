# Shared Layout Definitions

> Reused by every screen via `// @import shared.layout.ssdl.md#<name>`

---

## DefaultShell

Standard full-screen layout used by all non-modal screens.

```ssdl
// DefaultShell — extend on every screen that scrolls
UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#content, #footer, #overlay]
  }

  #content: Scroll {
    in: #screen
    pos: safe.top
    size: w:fill h:fill
    pad: lg
    behavior: [scroll_when_keyboard_open, dismiss_keyboard_on_scroll, pull_to_refresh]
    children: [#header, #body]
  }

  #header: VStack {
    in: #content
    pos: top.center
    align: center
    gap: sm
    size: w:fill h:hug
  }

  #body: VStack {
    in: #content
    pos: below(#header, md)
    align: stretch
    gap: md
    size: w:fill h:hug
  }

  #footer: Footer {
    in: #screen
    pos: sticky(bottom.safe)
    size: w:fill h:hug
    pad: md
    behavior: avoid_keyboard
    visible_when: $footer_visible
  }

  #overlay: Overlay {
    in: #screen
    layer: z:overlay
    visible_when: @loading
    children: [#loading_spinner]
  }

  #loading_spinner: Spinner {
    in: #overlay
    pos: parent.center
    size: md
    animate: spin
  }
}
```

---

## ListShell

Layout variant for list screens — no scrollable footer, sticky header.

```ssdl
// ListShell — for paginated list screens
UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#list_header, #list_body, #overlay]
  }

  #list_header: VStack {
    in: #screen
    pos: safe.top
    size: w:fill h:hug
    pad: md
    style: heading_md
    children: [#screen_title, #status_banner]
  }

  #status_banner: Banner {
    in: #list_header
    type: warning
    visible_when: $outlet_not_active
    text: copy.common.outlet_not_active
  }

  #list_body: List {
    in: #screen
    pos: below(#list_header, none)
    size: w:fill h:fill
    pagination: endless_scroll
    empty_state: #empty_state
    on_scroll_end: loadNextPage() when $has_next_page
    behavior: [pull_to_refresh, preserve_scroll_position]
  }

  #empty_state: VStack {
    pos: parent.center
    align: center
    gap: md
    children: [#empty_icon, #empty_title, #empty_body]
  }

  #overlay: Overlay {
    in: #screen
    layer: z:overlay
    visible_when: @loading && $items.empty
    children: [#skeleton_list]
  }

  #skeleton_list: VStack {
    in: #overlay
    gap: sm
    pad: md
  }
}
```

---

## FormShell

Layout for form/action screens with a sticky submit footer.

```ssdl
// FormShell — for action/form screens
UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#form_content, #form_footer, #form_overlay]
  }

  #form_content: Scroll {
    in: #screen
    pos: safe.top
    size: w:fill h:fill
    pad: lg
    behavior: [scroll_when_keyboard_open, dismiss_keyboard_on_scroll]
    children: [#form_header, #form_body, #error_section]
  }

  #form_header: VStack {
    in: #form_content
    pos: top
    align: start
    gap: xs
    size: w:fill h:hug
  }

  #form_body: VStack {
    in: #form_content
    pos: below(#form_header, lg)
    align: stretch
    gap: md
    size: w:fill h:hug
  }

  #error_section: Banner {
    in: #form_content
    type: error
    text: $error_msg
    visible_when: $error_msg.exists
    animate: slide_down(sm)
    a11y: announce_when_visible
  }

  #form_footer: Footer {
    in: #screen
    pos: sticky(bottom.safe)
    size: w:fill h:hug
    pad: md
    behavior: avoid_keyboard
    children: [#submit_btn]
  }

  #form_overlay: Overlay {
    in: #screen
    layer: z:overlay
    visible_when: @saving
    children: [#saving_spinner]
  }

  #saving_spinner: Spinner {
    in: #form_overlay
    pos: parent.center
    size: md
  }
}
```

---

## Tab Shells (per actor role)

Defines which tabs each actor sees after `Home/Dashboard` resolves permissions.

```ssdl
// TabShell definitions — rendered by Home/Dashboard based on effective permissions

TabShell.Customer {
  tabs: [
    { id: catalog,      label: "Catalog",       icon: grid,     route: /catalog/products },
    { id: my_orders,    label: "My Orders",     icon: list,     route: /orders/my },
    { id: notifications,label: "Notifications", icon: bell,     route: /notifications },
    { id: profile,      label: "Profile",       icon: person,   route: /profile }
  ]
}

TabShell.OutletOperator {
  tabs: [
    { id: pending_pool, label: "Pending",       icon: inbox,    route: /orders/pending },
    { id: claimed,      label: "Claimed",       icon: check,    route: /orders/claimed },
    { id: inventory,    label: "Inventory",     icon: box,      route: /inventory/lots },
    { id: cash,         label: "Cash",          icon: wallet,   route: /cash/receipts },
    { id: profile,      label: "Profile",       icon: person,   route: /profile }
  ]
}

TabShell.DeliveryAgent {
  tabs: [
    { id: my_tasks,     label: "My Tasks",      icon: truck,    route: /delivery/my-tasks },
    { id: task_queue,   label: "Queue",         icon: list,     route: /delivery/ready },
    { id: cash_reports, label: "Cash",          icon: wallet,   route: /cash/reports },
    { id: notifications,label: "Notifications", icon: bell,     route: /notifications },
    { id: profile,      label: "Profile",       icon: person,   route: /profile }
  ]
}

TabShell.CashSupervisor {
  tabs: [
    { id: cash_reports, label: "Reports",       icon: clipboard, route: /cash/reports },
    { id: cash_ledger,  label: "Ledger",        icon: wallet,   route: /cash/ledger },
    { id: notifications,label: "Notifications", icon: bell,     route: /notifications },
    { id: profile,      label: "Profile",       icon: person,   route: /profile }
  ]
}

TabShell.CatalogAdmin {
  tabs: [
    { id: vendors,      label: "Vendors",       icon: tag,      route: /admin/catalog/vendors },
    { id: products,     label: "Products",      icon: grid,     route: /admin/catalog/products },
    { id: profile,      label: "Profile",       icon: person,   route: /profile }
  ]
}

TabShell.OutletAdmin {
  tabs: [
    { id: outlets,      label: "Outlets",       icon: store,    route: /admin/outlets },
    { id: profile,      label: "Profile",       icon: person,   route: /profile }
  ]
}

TabShell.PermissionAdmin {
  tabs: [
    { id: user_lookup,  label: "Users",         icon: search,   route: /admin/users/lookup },
    { id: grants,       label: "Grants",        icon: key,      route: /admin/grants },
    { id: profile,      label: "Profile",       icon: person,   route: /profile }
  ]
}
```

---

## AuthShell

Full-screen layout for auth flow screens (no tab bar, no back nav into authenticated area).

```ssdl
// AuthShell — for PhoneEntry and OTPVerify
UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#auth_content, #auth_overlay]
  }

  #auth_content: Scroll {
    in: #screen
    pos: safe.top
    size: w:fill h:fill
    pad: xl
    behavior: scroll_when_keyboard_open
    children: [#auth_header, #auth_form]
  }

  #auth_header: VStack {
    in: #auth_content
    pos: top.center
    align: center
    gap: md
    pad: top:xxl bottom:xl
    children: [#brand_logo, #auth_title, #auth_subtitle]
  }

  #auth_form: VStack {
    in: #auth_content
    pos: below(#auth_header, lg)
    align: stretch
    gap: md
    size: w:fill h:hug
  }

  #auth_overlay: Overlay {
    in: #screen
    layer: z:overlay
    visible_when: @loading
    children: [#auth_spinner]
  }

  #auth_spinner: Spinner {
    in: #auth_overlay
    pos: parent.center
    size: md
  }
}
```
