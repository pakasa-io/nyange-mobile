# components.empty-state.ssdl.md — Empty State Component
#
# Reusable empty state placeholder for lists with no data.

COMPONENT EmptyState v1

META {
  feature: Core
  owner: Design System
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Displayed when a paginated list or data view has zero items. Shows an illustration, title message, and optional subtitle with a secondary action button.
}

MODEL {
  $empty_title!: String
  $empty_subtitle?: String
  $empty_action_label?: String
  $empty_action?: Action
}

UI {
  #empty_state: VStack {
    pos: parent.center
    align: center
    gap: md
    pad: xl

    children {
      #empty_illustration: Img {
        size: w:xl h:xl
        source: "empty_state_illustration"
      }

      #empty_title_text: Txt {
        text: $empty_title
        size: lg
        align: center
      }

      #empty_subtitle_text: Txt {
        text: $empty_subtitle?
        size: sm
        align: center
        visible_when: $empty_subtitle.exists
      }

      #empty_action_btn: Btn {
        text: $empty_action_label?
        size: w:hug h:lg
        visible_when: $empty_action_label.exists
        on_tap: $empty_action?
      }
    }
  }
}
