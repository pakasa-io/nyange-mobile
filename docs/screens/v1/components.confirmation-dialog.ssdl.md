# components.confirmation-dialog.ssdl.md — Confirmation Dialog Component
#
# Reusable modal confirmation dialog for destructive or consequential actions.

COMPONENT ConfirmationDialog v1

META {
  feature: Core
  owner: Design System
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  A modal confirmation dialog with title, message, confirm and cancel buttons. Used before destructive actions (cancel order, fail delivery, revoke permission) and irreversible transitions.
}

MODEL {
  $dialog_title!: String
  $dialog_message!: String
  $confirm_label!: String
  $cancel_label: String := "Cancel"
  $dialog_visible: Boolean := false
  $confirm_destructive: Boolean := false
  $on_confirm!: Action
  $on_cancel: Action := dismissDialog()
}

UI {
  #confirm_dialog: Modal {
    visible_when: $dialog_visible
    layer: z:modal
    pos: parent.center
    size: w:fill h:hug
    pad: lg
    gap: md

    children {
      #dialog_title: Txt {
        text: $dialog_title
        size: lg
        align: center
      }

      #dialog_message: Txt {
        text: $dialog_message
        size: md
        align: center
      }

      #dialog_actions: HStack {
        align: main:end cross:center
        gap: md

        children {
          #cancel_btn: Btn {
            text: $cancel_label
            size: w:hug h:lg
            on_tap: $on_cancel
          }

          #confirm_btn: Btn {
            text: $confirm_label
            size: w:hug h:lg
            destructive: $confirm_destructive
            on_tap: $on_confirm
          }
        }
      }
    }
  }
}

ACTIONS {
  dismissDialog() {
    $dialog_visible := false
  }
}
