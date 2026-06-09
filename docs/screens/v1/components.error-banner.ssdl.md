# components.error-banner.ssdl.md — Error Banner Component
#
# Reusable inline error banner for server errors, validation failures, and network issues.

COMPONENT ErrorBanner v1

META {
  feature: Core
  owner: Design System
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  An inline error message banner shown at the top of a screen or form. Supports dismissable and persistent variants, with optional retry action.
}

MODEL {
  $error_message!: String
  $error_code?: String
  $is_dismissable: Boolean := true
  $retry_action?: Action
  $retry_label: String := "Retry"
}

UI {
  #error_banner: Banner {
    in: #body
    pos: top
    size: w:fill h:hug
    align: stretch
    pad: md
    visible_when: $error_message.exists
    behavior: dismissable_when($is_dismissable)

    children {
      #error_icon: Icon {
        pos: parent.left
        size: sm
        icon: "error_outline"
      }

      #error_text: Txt {
        text: $error_message
        size: sm
        align: start
      }

      #error_retry_btn: Btn {
        text: $retry_label
        size: w:hug h:sm
        visible_when: $retry_action.exists
        on_tap: $retry_action?
      }
    }
  }
}

A11Y {
  screen_reader {
    #error_banner: announce_when_visible
    #error_text: "$error_message"
  }
}

STATES {
  @visible {
    trigger: $error_message.exists
    ui: show #error_banner
  }

  @hidden {
    trigger: !$error_message.exists
    ui: hide #error_banner
  }
}
