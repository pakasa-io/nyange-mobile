# components.primary-btn.ssdl.md — Primary Button Component
#
# Reusable primary action button with loading, disabled, and enabled states.

COMPONENT PrimaryBtn v1

META {
  feature: Core
  owner: Design System
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  A filled, full-width primary action button used for the main CTA on a screen. Supports enabled/disabled/loading visual states and an optional icon.
}

MODEL {
  $btn_label!: String
  $btn_icon?: Icon
  $btn_enabled: Boolean := false
  $btn_loading: Boolean := false
  $btn_on_tap: Action
}

UI {
  #primary_btn: Btn {
    size: w:fill h:lg
    align: center
    text: $btn_label
    icon: $btn_icon?
    enabled_when: $btn_enabled
    loading_when: $btn_loading
    on_tap: $btn_on_tap
  }
}

STATES {
  @enabled {
    trigger: $btn_enabled == true && $btn_loading == false
    ui: btn fully interactive, primary fill color
  }

  @disabled {
    trigger: $btn_enabled == false
    ui: btn grayed out, non-interactive
  }

  @loading {
    trigger: $btn_loading == true
    ui: spinner inside btn, non-interactive
  }
}

A11Y {
  screen_reader {
    #primary_btn: "$btn_label button"
    enabled: "Double tap to activate"
    disabled: "Currently unavailable"
    loading: "Loading, please wait"
  }
  touch_targets: >=44pt
}
