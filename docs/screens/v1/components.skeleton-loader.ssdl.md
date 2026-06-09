# components.skeleton-loader.ssdl.md — Skeleton Loading Component
#
# Reusable skeleton loading placeholders for list and detail views.

COMPONENT SkeletonLoader v1

META {
  feature: Core
  owner: Design System
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Animated skeleton placeholders shown during data loading. Used as shimmer blocks in list items, detail screens, and card layouts before real content renders.
}

MODEL {
  $skeleton_type: Enum(list_item, card, detail, text_line) := list_item
  $skeleton_count: Integer := 5
  $skeleton_visible: Boolean := true
}

UI {
  #skeleton_placeholder: VStack {
    visible_when: $skeleton_visible
    gap: md

    repeat_for: range(1, $skeleton_count)

    children {
      #skeleton_item: Skeleton {
        size: w:fill h:lg
        type: $skeleton_type
      }
    }
  }
}

STATES {
  @animating {
    trigger: $skeleton_visible == true
    ui: shimmer animation
  }

  @dismissed {
    trigger: $skeleton_visible == false
    ui: hide skeleton, show content
  }
}
