# layout.default.ssdl.md — Default Mobile Screen Layout
#
# Shared layout. Referenced by screens via `uses: layout.default`.
# Provides the standard SafeArea > Scroll > Content > Footer structure.

LAYOUT DefaultMobileLayout v1

META {
  feature: Core
  owner: Design System
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Provide a standard mobile screen skeleton: SafeArea wrapper, scrollable content region, sticky footer, and overlay layer. Every production screen that needs scrollable content with optional footer/overlay should reference this layout.
}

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
    behavior: [scroll_when_keyboard_open, dismiss_keyboard_on_scroll, preserve_scroll_position]
    children: [#header, #body]
  }

  #header: VStack {
    in: #content
    pos: top
    align: center
    gap: sm
  }

  #body: VStack {
    in: #content
    pos: below(#header, lg)
    align: stretch
    gap: md
  }

  #footer: Footer {
    in: #screen
    pos: sticky(bottom.safe)
    size: w:fill h:hug
    pad: md
    behavior: avoid_keyboard
    visible_when: $has_footer == true
  }

  #overlay: Overlay {
    in: #screen
    layer: z:overlay
    visible_when: @loading or @modal_open
  }
}

STATES {
  @idle {
    trigger: screen.view
    ui: show all content
  }

  @loading {
    trigger: async operation started
    ui: show #overlay, disable interactive elements
  }

  @modal_open {
    trigger: modal presented
    ui: show #overlay
  }
}
