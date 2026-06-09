# SSDL: Single-Screen Specification Definition Language

**Version:** 1.0  
**Artifact type:** Markdown specification  
**Purpose:** Define a compact, expressive, text-first format for specifying a single mobile app screen, including UI/UX, layout hints, component nesting, business logic, state behavior, navigation, data/API contracts, analytics, accessibility, errors, and acceptance criteria.

---

## 0. Executive summary

SSDL, short for **Single-Screen Specification Definition Language**, is a lightweight text format for describing mobile app screen requirements. It is designed to be readable by product, design, engineering, QA, analytics, and AI/code-generation workflows.

SSDL is not meant to replace design files or implementation code. It describes **screen intent**: what the screen contains, how it behaves, what data it depends on, what business rules apply, and how users move through it.

The format supports two modes:

1. **Full mode** for engineering handoff and QA.
2. **Compact mode** for fast product/design iteration.

The format intentionally uses layout **hints**, not absolute pixel-perfect implementation rules. For example, it uses `center`, `top.right`, `below(#title, md)`, `w:fill`, `h:hug`, `smaller(#title)`, and `sticky(bottom.safe)` rather than exact coordinates.

---

## 1. Design goals

SSDL should be:

| Goal | Description |
|---|---|
| Human-readable | A PM, designer, engineer, or QA tester should understand the screen without needing a parser. |
| Precise enough for delivery | The spec should reduce ambiguity around UI elements, states, business rules, and edge cases. |
| Implementation-agnostic | The same spec should work for iOS, Android, React Native, Flutter, SwiftUI, Jetpack Compose, or web-mobile. |
| AI-friendly | The structure should be consistent enough to support generation, summarization, linting, and conversion into tickets or test cases. |
| Flexible | A simple screen should remain short; a complex screen should support detailed logic. |
| Testable | Acceptance criteria and state transitions should be explicit enough for QA. |
| Accessible by default | Accessibility expectations should be specified, not treated as an afterthought. |

---

## 2. Core concepts

An SSDL file describes one screen.

A **screen** includes:

- identity and metadata,
- route/navigation information,
- screen data model,
- UI component tree,
- visual layout directives,
- states and state transitions,
- validation rules,
- business rules,
- event flows,
- pseudocode actions,
- API/data contracts,
- analytics events,
- accessibility expectations,
- error handling,
- acceptance criteria.

Recommended file naming:

```txt
screen.<feature>.<screen-name>.ssdl.md
```

Examples:

```txt
screen.auth.login.ssdl.md
screen.checkout.payment-method.ssdl.md
screen.profile.edit-profile.ssdl.md
screen.onboarding.choose-plan.ssdl.md
```

---

## 3. SSDL shorthand symbols

| Symbol / keyword | Meaning | Example |
|---|---|---|
| `SCREEN` | Declares the screen | `SCREEN Login v1` |
| `META` | Ownership and lifecycle metadata | `status: ready` |
| `ROUTE` | Route, params, auth, entry type | `path: /login` |
| `MODEL` | Screen-local data fields | `$email!: Email := ""` |
| `$field` | Screen model field | `$password` |
| `!` | Required field | `$email!` |
| `?` | Optional field or param | `$avatar_url?` |
| `#id` | UI component ID | `#login_btn` |
| `@state` | Screen state | `@loading` |
| `:=` | Assignment or default value | `$loading := false` |
| `==>` | Derived/computed field | `$can_submit ==> $form_valid && !$loading` |
| `=>` | Effect/result | `401 => show #error_banner` |
| `->` | Navigation or transition | `login.success -> Home` |
| `~>` | Async call / external operation | `submit ~> POST /auth/login` |
| `on` | Event trigger | `on tap #submit_btn` |
| `when` | Guard/condition | `when $can_submit` |
| `do` | Execute action | `do submitLogin()` |
| `emit` | Analytics/event emission | `emit login_submitted` |
| `show` / `hide` | Visibility effect | `show #error_banner` |
| `enable` / `disable` | Interactivity effect | `disable #submit_btn` |
| `nav` | Navigate to destination | `nav Home` |
| `BR-xx` | Business rule ID | `BR-01` |
| `VAL-xx` | Validation rule ID | `VAL-02` |
| `ERR-xx` | Error case ID | `ERR-401` |
| `AC-xx` | Acceptance criterion ID | `AC-05` |


## 3.1 DDL alias layer and compact shorthand mapping

SSDL supports both full section names and compact aliases. The full names are preferred for production handoff; aliases are allowed for fast drafting.

### Section aliases

| Compact alias | Full section |
|---|---|
| `VAL` | `VALIDATION` |
| `BR` | `BUSINESS_RULES` |
| `ACTION` | `ACTIONS` |
| `AC` | `ACCEPTANCE` |
| `A11Y` | `A11Y` |
| `NAV` | `NAVIGATION` |

Example:

```ssdl
VAL
  $email.empty => "Email is required"
```

Equivalent full form:

```ssdl
VALIDATION {
  VAL-01: $email.empty => "Email is required"
}
```

### Property aliases

| Compact alias | Full directive |
|---|---|
| `show:<condition>` | `visible_when: <condition>` |
| `hide:<condition>` | `hidden_when: <condition>` |
| `enabled:<condition>` | `enabled_when: <condition>` |
| `loading:<condition>` | `loading_when: <condition>` |
| `on:<action>` | default component event, usually `on_tap:<action>` for buttons/links |
| `-> Destination` | `on_tap: nav Destination` when used on an interactive component |
| `auth:none` | `auth: not_required` |
| `auth:req` | `auth: required` |
| `Bool` | `Boolean` |

Example:

```ssdl
#submit: Btn "Log In" enabled:$can_submit loading:@loading on:submitLogin()
```

Equivalent full form:

```ssdl
#submit: Btn "Log In" {
  enabled_when: $can_submit
  loading_when: @loading
  on_tap: submitLogin()
}
```

### Copy aliases

For text-like components, `text:` and the inline quoted string both represent visible copy.

```ssdl
#title: Txt "Welcome back"
```

Equivalent:

```ssdl
#title: Txt {
  text: "Welcome back"
}
```

For input-like components, `label:` represents the user-visible field label.

```ssdl
#email_input: Input {
  label: copy.login.email_label
}
```

---

## 4. File-level structure

A complete SSDL file should use this order unless a team standard says otherwise.

```ssdl
SCREEN <ScreenName> v<version>

META { ... }
PURPOSE { ... }
SCOPE { ... }
ROUTE { ... }
ACTORS { ... }
ENTRY { ... }
EXIT { ... }
MODEL { ... }
DATA { ... }
COPY { ... }
UI { ... }
STATES { ... }
VALIDATION { ... }
VALIDATION_UI { ... }
BUSINESS_RULES { ... }
ACTIONS { ... }
FLOW { ... }
API { ... }
NAVIGATION { ... }
ANALYTICS { ... }
A11Y { ... }
ERRORS { ... }
ACCEPTANCE { ... }
OPEN_QUESTIONS { ... }
```

Only `SCREEN`, `ROUTE`, `MODEL`, `UI`, `STATES`, `FLOW`, and `ACCEPTANCE` are mandatory for every production screen. Other sections may be omitted for very simple screens, but the recommended production default is to include all sections, even if some are short.

---

## 5. Top-level grammar

This is a practical grammar, not a formal compiler grammar. It defines how the notation should be written and interpreted.

```ssdl
Document        := ScreenDecl Section+
ScreenDecl      := "SCREEN" ScreenName "v" Version
Section         := META | PURPOSE | SCOPE | ROUTE | ACTORS | ENTRY | EXIT
                 | MODEL | DATA | COPY | UI | STATES | VALIDATION
                 | VALIDATION_UI | BUSINESS_RULES | ACTIONS | FLOW | API
                 | NAVIGATION | ANALYTICS | A11Y | ERRORS | ACCEPTANCE
                 | OPEN_QUESTIONS

Identifier      := letter (letter | digit | "_" | "-")*
ComponentId     := "#" Identifier
FieldId         := "$" Identifier
StateId         := "@" Identifier
RuleId          := ("BR" | "VAL" | "ERR" | "AC") "-" digit+
Condition       := expression returning Boolean
Effect          := assignment | uiEffect | navigation | actionCall | eventEmit
String          := quoted text
Block           := "{" lines "}"
```

---

## 6. Screen declaration

Use a short screen name and a version number.

```ssdl
SCREEN Login v1
```

For screen variants, use descriptive names rather than hidden conditionals.

```ssdl
SCREEN CheckoutPayment v2
SCREEN CheckoutPaymentGuest v1
SCREEN CheckoutPaymentSavedCard v1
```

---

## 7. META section

Use `META` for ownership, delivery status, and lifecycle management.

```ssdl
META {
  feature: Authentication
  owner: Growth/Auth Team
  author: Product Manager
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-05-31
}
```

Recommended values:

| Field | Meaning | Example values |
|---|---|---|
| `feature` | Product area | `Authentication`, `Checkout`, `Profile` |
| `owner` | Responsible team/person | `Growth/Auth Team` |
| `platform` | Target surface | `ios`, `android`, `web`, `all` |
| `priority` | Delivery importance | `P0`, `P1`, `P2` |
| `status` | Spec lifecycle | `draft`, `review`, `ready`, `in_build`, `shipped`, `deprecated` |
| `last_updated` | Last meaningful spec update | `YYYY-MM-DD` |

---

## 8. PURPOSE and SCOPE sections

Use `PURPOSE` to explain why the screen exists. Use `SCOPE` to prevent accidental feature creep.

```ssdl
PURPOSE {
  Allow registered users to authenticate with email and password.
}

SCOPE {
  in:
    - Email/password login
    - Forgot password entry point
    - Signup entry point

  out:
    - Social login
    - Passwordless login
    - Multi-factor authentication
}
```

---

## 9. ROUTE section

Use `ROUTE` to define how the screen is addressed and whether authentication is required.

```ssdl
ROUTE {
  path: /login
  type: screen
  auth: not_required
  params: {
    entry_source?: String
    redirect_to?: String
  }
}
```

Recommended route fields:

| Field | Meaning | Example values |
|---|---|---|
| `path` | Canonical route path | `/login`, `/checkout/payment` |
| `type` | Presentation mode | `screen`, `modal`, `bottom_sheet`, `dialog`, `tab` |
| `auth` | Auth requirement | `required`, `not_required`, `optional` |
| `params` | Route params | `order_id!: ID` |
| `deep_links` | External links | `myapp://login` |
| `restore_behavior` | Behavior after app restore | `restore`, `reload`, `redirect` |

Example with required params:

```ssdl
ROUTE {
  path: /orders/:order_id
  type: screen
  auth: required
  params: {
    order_id!: ID
    open_receipt?: Boolean := false
  }
}
```

---

## 10. ACTORS section

Use `ACTORS` to define who or what interacts with the screen.

```ssdl
ACTORS {
  primary: RegisteredUser
  secondary: AuthService
  systems: [AnalyticsService, SecureStorage]
}
```

---

## 11. ENTRY and EXIT sections

Use these sections to describe how users arrive and leave.

```ssdl
ENTRY {
  - from: AppLaunch
    when: user.authenticated == false

  - from: SessionExpired
    when: token.expired == true
}

EXIT {
  - to: Home
    when: login.success && $redirect_to.empty

  - to: ForgotPassword
    when: tap #forgot_link
}
```

Prefer `ENTRY`/`EXIT` for high-level journey mapping and `NAVIGATION` for implementation-level route transitions.

---

## 12. MODEL section

Use `MODEL` to define screen-local data, defaults, required fields, optional fields, and derived values.

```ssdl
MODEL {
  $email!: Email := ""
  $password!: String := ""
  $remember_me: Boolean := false
  $error_msg?: String
  $is_loading: Boolean := false

  $email_valid ==> matchesEmail(trim($email))
  $password_valid ==> length($password) >= 8
  $form_valid ==> $email_valid && $password_valid
  $can_submit ==> $form_valid && !$is_loading
}
```

### 12.1 Field notation

```ssdl
$field_name!: Type := default
$field_name?: Type
$derived_field ==> expression
```

| Notation | Meaning |
|---|---|
| `$email!` | Required screen field |
| `$error_msg?` | Optional field |
| `:=` | Default value or assignment |
| `==>` | Computed/derived value |

### 12.2 Recommended types

```txt
String
Text
Email
Password
Number
Integer
Decimal
Money
Boolean
Date
DateTime
Enum(...)
Object(...)
Array(...)
URL
ImageURL
ID
Token
Phone
JSON
```

Examples:

```ssdl
MODEL {
  $plan_id!: ID
  $billing_cycle: Enum(monthly, annual) := monthly
  $subtotal: Money := 0
  $discount?: Money
  $total ==> $subtotal - coalesce($discount, 0)
}
```

---

## 13. DATA section

Use `DATA` to declare where information comes from and where it is written.

```ssdl
DATA {
  source: mixed

  read:
    - route_param: redirect_to?
    - local: saved_email?
    - remote: GET /users/me

  write:
    - secure_storage: auth_token
    - secure_storage: refresh_token
    - analytics: login events
}
```

Recommended source values:

```txt
local
remote
mixed
none
```

Use `DATA` to avoid ambiguity about whether a value comes from route params, local storage, backend response, cached state, or user input.

---

## 14. COPY section

Use `COPY` for user-facing text and localization keys.

```ssdl
COPY {
  login.title: "Welcome back"
  login.subtitle: "Log in to continue"
  login.email_label: "Email"
  login.password_label: "Password"
  login.submit: "Log In"
  login.error.invalid_credentials: "Email or password is incorrect."
}
```

Recommended rule: all user-facing strings in `UI`, `ERRORS`, `VALIDATION`, and `A11Y` should either reference `COPY` keys or intentionally inline short one-off text.

Preferred:

```ssdl
#title: Txt {
  text: copy.login.title
}
```

Allowed for quick drafts:

```ssdl
#title: Txt "Welcome back"
```

---

## 15. UI section overview

The `UI` section defines the component tree, component labels, bindings, layout hints, visibility, enabled states, events, and accessibility hooks.

A component declaration uses this structure:

```ssdl
#component_id: ComponentType "optional visible copy" {
  in: #parent_component
  pos: <position_directive>
  align: <alignment_directive>
  size: <size_directive>
  gap: <spacing_token>
  pad: <spacing_token>
  margin: <spacing_token>
  layer: <layer_directive>
  behavior: <behavior_directive>
  bind: $field
  visible_when: <condition>
  enabled_when: <condition>
  loading_when: <condition_or_state>
  children: [#child_1, #child_2]
  on_tap: <action_or_nav>
  a11y: <accessibility_directive>
}
```

Concise example:

```ssdl
#login_btn: Btn "Log In" {
  in: #form
  pos: below(#password_input, md)
  align: stretch
  size: w:fill h:lg
  enabled_when: $can_submit
  loading_when: @loading
  on_tap: submitLogin()
}
```

Interpretation: The login button is inside `#form`, placed below `#password_input` with medium spacing, stretched across the available width, large height, enabled only when `$can_submit` is true, and shows a loading treatment during `@loading`.

---

## 16. Component taxonomy

### 16.1 Content components

| Type | Meaning |
|---|---|
| `Txt` | Static text |
| `RichTxt` | Rich/formatted text |
| `Img` | Image |
| `Icon` | Icon |
| `Avatar` | User/profile image |
| `Badge` | Small label/status marker |
| `Divider` | Visual divider |
| `Spacer` | Flexible empty space |

### 16.2 Input components

| Type | Meaning |
|---|---|
| `Input` | Text input |
| `Pwd` | Password input |
| `TextArea` | Multiline input |
| `Search` | Search input |
| `Chk` | Checkbox |
| `Radio` | Radio button |
| `Switch` | Toggle |
| `Select` | Picker/dropdown |
| `Slider` | Range/value slider |
| `Stepper` | Increment/decrement control |
| `DatePicker` | Date selector |
| `FilePicker` | File/image selector |

### 16.3 Action components

| Type | Meaning |
|---|---|
| `Btn` | Button |
| `IconBtn` | Icon button |
| `Link` | Tappable text/link |
| `MenuBtn` | Button opening a menu |
| `FAB` | Floating action button |

### 16.4 Feedback components

| Type | Meaning |
|---|---|
| `Banner` | Inline/global message |
| `Toast` | Temporary message |
| `Snackbar` | Temporary bottom message/action |
| `Spinner` | Loading indicator |
| `Skeleton` | Loading placeholder |
| `Progress` | Progress indicator |
| `Modal` | Modal dialog |
| `Sheet` | Bottom sheet |
| `Tooltip` | Helper overlay |

### 16.5 Layout components

| Type | Meaning |
|---|---|
| `Container` | Generic parent |
| `SafeArea` | Safe-area-aware wrapper |
| `Scroll` | Scrollable container |
| `VStack` | Vertical stack |
| `HStack` | Horizontal stack |
| `ZStack` | Layered stack |
| `Grid` | Grid layout |
| `Card` | Grouped content container |
| `Section` | Semantic content group |
| `Header` | Top region |
| `Footer` | Bottom region |
| `Overlay` | Overlay layer |
| `List` | List container |
| `ListItem` | List row/item |
| `Tabs` | Tab set |

---

## 17. UI directive grammar

```ssdl
UIComponent     := ComponentId ":" ComponentType [String] ComponentBlock
ComponentBlock  := "{" ComponentDirective* "}"

ComponentDirective := ParentDirective
                    | PositionDirective
                    | AlignmentDirective
                    | SizeDirective
                    | SpacingDirective
                    | LayerDirective
                    | BehaviorDirective
                    | BindingDirective
                    | ConditionDirective
                    | EventDirective
                    | ChildrenDirective
                    | AccessibilityDirective
                    | CustomDirective

ParentDirective       := "in:" ComponentId
PositionDirective     := "pos:" Position
AlignmentDirective    := "align:" Alignment
SizeDirective         := "size:" SizeExpr
SpacingDirective      := ("gap:" | "pad:" | "margin:" | "inset:") SpacingToken
LayerDirective        := "layer:" LayerExpr
BehaviorDirective     := "behavior:" BehaviorExpr
BindingDirective      := "bind:" FieldId
ConditionDirective    := ("visible_when:" | "enabled_when:" | "loading_when:") Condition
EventDirective        := "on_" EventName ":" Effect
ChildrenDirective     := "children:" "[" ComponentId* "]"
AccessibilityDirective:= "a11y:" AccessibilityExpr
```

---

## 18. Nesting and component relationships

SSDL supports two ways to express nesting: explicit parent references and inline children.

### 18.1 Explicit parent references

```ssdl
#screen: SafeArea {
  children: [#content, #footer]
}

#content: Scroll {
  in: #screen
  children: [#header, #form]
}

#form: VStack {
  in: #content
  children: [#email_input, #password_input, #login_btn]
}
```

### 18.2 Inline nesting

```ssdl
#content: Scroll {
  in: #screen

  children {
    #header: VStack {
      children {
        #title: Txt "Welcome back"
        #subtitle: Txt "Log in to continue"
      }
    }

    #form: VStack {
      children {
        #email_input: Input "Email"
        #password_input: Pwd "Password"
        #login_btn: Btn "Log In"
      }
    }
  }
}
```

### 18.3 Recommended rule

For production handoff, prefer explicit `in:` and `children:` references because they are easier to lint, diff, and convert into implementation tasks.

---

## 19. Positioning directives

Use `pos` to specify where an element belongs. Positioning should be semantic, not pixel-perfect.

### 19.1 Anchor positions

```ssdl
pos: top
pos: bottom
pos: left
pos: right
pos: center

pos: top.left
pos: top.center
pos: top.right

pos: middle.left
pos: middle.center
pos: middle.right

pos: bottom.left
pos: bottom.center
pos: bottom.right
```

Anchor qualifiers:

```ssdl
pos: screen.top.center
pos: parent.center
pos: safe.top.right
pos: content.bottom
pos: keyboard.above
```

Examples:

```ssdl
#title: Txt "Welcome back" {
  pos: parent.top.center
}

#close_btn: IconBtn "Close" {
  pos: safe.top.right
}

#empty_state: Card {
  pos: parent.center
}
```

### 19.2 Relative positions

```ssdl
pos: below(#target)
pos: below(#target, sm)
pos: above(#target, md)
pos: left_of(#target, xs)
pos: right_of(#target, xs)
pos: before(#target)
pos: after(#target)
pos: between(#a, #b)
pos: near(#target)
```

Examples:

```ssdl
#subtitle: Txt "Log in to continue" {
  pos: below(#title, xs)
  align: center
}

#password_input: Pwd "Password" {
  pos: below(#email_input, md)
  size: same_w(#email_input) h:lg
}

#forgot_link: Link "Forgot password?" {
  pos: below(#password_input, sm)
  align: end
}
```

### 19.3 Inside and overlay positions

```ssdl
pos: inside(#card, top.left)
pos: inside(#avatar, bottom.right)
pos: overlay(#target, top.right)
pos: overlay(#target, bottom.center)
```

Examples:

```ssdl
#edit_avatar_btn: IconBtn "Edit" {
  pos: overlay(#avatar_img, bottom.right)
  size: smaller(#avatar_img, 2)
}

#badge: Badge "PRO" {
  pos: overlay(#plan_card, top.right)
  size: xs
}
```

### 19.4 Sticky and floating positions

```ssdl
pos: sticky(top)
pos: sticky(bottom)
pos: sticky(bottom.safe)
pos: floating(bottom.right)
pos: floating(top.right)
```

Examples:

```ssdl
#checkout_footer: Footer {
  pos: sticky(bottom.safe)
  size: w:fill h:hug
  pad: md
}

#add_fab: FAB "+" {
  pos: floating(bottom.right)
  size: lg
}
```

---

## 20. Alignment directives

Use `align` for internal or external alignment.

### 20.1 Simple alignment

```ssdl
align: start
align: center
align: end
align: stretch
```

Examples:

```ssdl
#header: VStack {
  align: center
}

#form: VStack {
  align: stretch
}

#forgot_link: Link "Forgot password?" {
  align: end
}
```

### 20.2 Axis alignment

Use `main` and `cross` for stack-like containers.

```ssdl
align: main:start cross:stretch
align: main:center cross:center
align: main:end cross:center
align: main:space_between cross:center
align: main:space_around cross:center
```

Example:

```ssdl
#signup_row: HStack {
  align: main:center cross:center
  gap: xs
}
```

### 20.3 Reference alignment

```ssdl
align: align_to(#target.left)
align: align_to(#target.right)
align: align_to(#target.center)
align: baseline_of(#target)
```

Example:

```ssdl
#helper_text: Txt "Use at least 8 characters" {
  pos: below(#password_input, xs)
  align: align_to(#password_input.left)
}
```

---

## 21. Sizing directives

Use `size` to express intended size. Do not use exact dimensions unless a platform-specific implementation note requires it.

### 21.1 Base size tokens

```txt
xxs
xs
sm
md
lg
xl
xxl
```

Recommended interpretation:

| Token | Meaning |
|---|---|
| `xxs` | Tiny element, such as a dot or small badge |
| `xs` | Extra-small element |
| `sm` | Small element |
| `md` | Default/medium element |
| `lg` | Large, primary, or comfortable touch element |
| `xl` | Extra-large or prominent element |
| `xxl` | Hero-sized or highly prominent element |

### 21.2 Width and height hints

```ssdl
size: w:fill
size: w:hug
size: w:wrap
size: w:content
size: w:full
size: w:screen

size: h:fill
size: h:hug
size: h:wrap
size: h:content
size: h:sm
size: h:lg
```

Recommended meanings:

| Token | Meaning |
|---|---|
| `hug` | Size tightly to content |
| `wrap` | Wrap content, allowing line breaks or natural expansion |
| `fill` | Fill available parent space |
| `full` | Full size of parent on that axis |
| `screen` | Full screen size on that axis |
| `content` | Natural content size |

Examples:

```ssdl
#avatar_img: Img {
  size: w:lg h:lg
}

#login_btn: Btn "Log In" {
  size: w:fill h:lg
}

#terms_text: Txt {
  size: w:fill h:wrap
}
```

### 21.3 Relative sizing

```ssdl
size: same(#target)
size: same_w(#target)
size: same_h(#target)
size: smaller(#target)
size: smaller(#target, 1)
size: smaller(#target, 2)
size: larger(#target)
size: larger(#target, 1)
size: half_of(#target)
size: third_of(#target)
size: min(a, b)
size: max(a, b)
```

Examples:

```ssdl
#confirm_password_input: Pwd "Confirm password" {
  size: same_w(#password_input) h:lg
}

#secondary_btn: Btn "Cancel" {
  size: same_w(#primary_btn)
}

#badge: Badge "NEW" {
  size: smaller(#plan_card, 2)
}
```

### 21.4 Sizing conflict rule

If both a general size and axis-specific size are present, axis-specific values win.

```ssdl
#cta: Btn "Continue" {
  size: lg w:fill
}
```

Interpretation: large button treatment, width fills parent.

---

## 22. Spacing directives

Use spacing tokens for gaps, padding, margins, and insets.

```txt
none
xxs
xs
sm
md
lg
xl
xxl
```

### 22.1 Spacing properties

| Directive | Meaning |
|---|---|
| `gap` | Space between children in a container |
| `pad` | Internal padding inside a component |
| `margin` | External spacing around a component |
| `inset` | Safe or edge inset, often for overlays/footers |

Examples:

```ssdl
#form: VStack {
  gap: md
  pad: lg
}

#card: Card {
  margin: md
  pad: lg
}

#footer: Footer {
  pos: sticky(bottom.safe)
  inset: safe.bottom
  pad: md
}
```

### 22.2 Directional spacing

Directional forms are allowed when needed.

```ssdl
pad: top:lg right:md bottom:lg left:md
margin: top:sm bottom:xl
inset: bottom:safe
```

---

## 23. Layering and z-order directives

Use `layer` when components overlap or sit above/below other elements.

```ssdl
layer: above(#content)
layer: below(#modal)
layer: z:0
layer: z:1
layer: z:overlay
layer: z:modal
layer: z:toast
```

Examples:

```ssdl
#loading_overlay: Overlay {
  in: #screen
  layer: above(#content)
  visible_when: @loading
}

#toast: Toast {
  layer: z:toast
  pos: floating(bottom.center)
}
```

Recommended z-order semantics:

| Layer | Meaning |
|---|---|
| `z:0` | Default content |
| `z:1` | Above default content |
| `z:overlay` | Full-screen or partial overlay |
| `z:modal` | Modal/dialog level |
| `z:toast` | Transient message above most UI |

---

## 24. Behavior directives

Use `behavior` to express runtime layout behavior.

```ssdl
behavior: safe_area_aware
behavior: scroll_when_keyboard_open
behavior: avoid_keyboard
behavior: dismiss_keyboard_on_scroll
behavior: collapse_on_small_screen
behavior: stack_on_small_screen
behavior: hide_on_compact
behavior: sticky_on_scroll
behavior: pin_footer_on_tall_screen
behavior: preserve_scroll_position
behavior: pull_to_refresh
```

Examples:

```ssdl
#content: Scroll {
  behavior: scroll_when_keyboard_open
}

#footer: Footer {
  behavior: avoid_keyboard
  pos: sticky(bottom.safe)
}

#button_row: HStack {
  behavior: stack_on_small_screen
}
```

Multiple behaviors may be listed:

```ssdl
#content: Scroll {
  behavior: [scroll_when_keyboard_open, dismiss_keyboard_on_scroll, preserve_scroll_position]
}
```

---

## 25. Visibility, enabled, and loading directives

Use condition directives to connect UI to model/state.

```ssdl
visible_when: $error_msg.exists
enabled_when: $can_submit
loading_when: @loading
hidden_when: keyboard.open
readonly_when: $is_locked
```

Examples:

```ssdl
#error_banner: Banner {
  text: $error_msg
  visible_when: $error_msg.exists
}

#submit_btn: Btn "Submit" {
  enabled_when: $form_valid && !$is_loading
  loading_when: $is_loading
}
```

Recommended interpretation:

| Directive | Meaning |
|---|---|
| `visible_when` | Component exists or is visible only if condition is true |
| `hidden_when` | Component is hidden if condition is true |
| `enabled_when` | Component accepts interaction only if condition is true |
| `readonly_when` | Component visible but not editable |
| `loading_when` | Component shows loading treatment |

---

## 26. Binding directives

Use `bind` to connect a UI component to a model field.

```ssdl
#email_input: Input "Email" {
  bind: $email
  keyboard: email
}
```

For one-way display:

```ssdl
#profile_name: Txt {
  text: $user.name
}
```

For collection binding:

```ssdl
#orders_list: List {
  data: $orders
  item: #order_row
}

#order_row: ListItem {
  repeat_for: $orders as $order
  title: $order.title
  subtitle: $order.status
}
```

---

## 27. Event directives

Use `on_*` for component-specific events.

```ssdl
on_tap: submitLogin()
on_change: validate $email
on_focus: set $active_field := email
on_blur: validate $email
on_submit: submitLogin()
on_scroll_end: loadNextPage()
on_refresh: refreshData()
```

Examples:

```ssdl
#password_input: Pwd "Password" {
  bind: $password
  on_submit: submitLogin() when $can_submit
}

#retry_btn: Btn "Retry" {
  visible_when: @error
  on_tap: retryLastAction()
}
```

---

## 28. State section

Use `STATES` to define named screen states and what the UI should do in each state.

```ssdl
STATES {
  @idle {
    trigger: screen.view
    ui: show form, hide #error_banner
    allowed_actions: [editFields, tapForgotPassword]
  }

  @loading {
    trigger: submitLogin.started
    ui: disable form, show spinner in #login_btn
    allowed_actions: []
  }

  @error {
    trigger: submitLogin.failed
    ui: show #error_banner, enable form
    allowed_actions: [editFields, submitLogin]
  }
}
```

### 28.1 Recommended state names

```txt
@idle
@loading
@loaded
@empty
@valid
@invalid
@dirty
@saving
@success
@error
@offline
@permission_denied
@locked
```

### 28.2 State-transition table format

Use a transition table for complex behavior.

```ssdl
STATE_TRANSITIONS {
  @idle + input.changed when $form_valid -> @valid
  @idle + input.changed when !$form_valid -> @invalid
  @valid + tap #submit_btn -> @loading
  @loading + api.success -> @success
  @loading + api.failure -> @error
  @error + input.changed -> @dirty
}
```

---

## 29. Validation section

Use `VALIDATION` for field-level validation rules.

```ssdl
VALIDATION {
  VAL-01: $email.empty => "Email is required"
  VAL-02: !$email.matches(email_regex) => "Enter a valid email"
  VAL-03: $password.empty => "Password is required"
  VAL-04: length($password) < 8 => "Password must be at least 8 characters"
}
```

Use `VALIDATION_UI` to specify when validation errors are displayed.

```ssdl
VALIDATION_UI {
  show field error after:
    - field.blur
    - submit attempted

  clear field error when:
    - user edits field

  form_submit:
    - set $submit_attempted := true
    - show all field errors
}
```

Recommended validation display conventions:

| Situation | Recommended behavior |
|---|---|
| Field untouched | Do not show field error |
| Field blurred and invalid | Show field error |
| Submit attempted | Show all relevant field errors |
| User edits invalid field | Clear or live-update field error |
| Server-side error | Show inline/global error as appropriate |

---

## 30. Business rules section

Use `BUSINESS_RULES` for product or domain behavior that is not just UI validation.

```ssdl
BUSINESS_RULES {
  BR-01: when $form_valid == false => disable #login_btn

  BR-02: when LoginAPI.login returns 401 =>
    $error_msg := copy.login.error.invalid_credentials

  BR-03: when login succeeds && $redirect_to.exists =>
    nav $redirect_to

  BR-04: when login succeeds && $redirect_to.empty =>
    nav Home
}
```

Good business rules are:

- deterministic,
- testable,
- tied to a business outcome,
- independent of visual styling where possible.

---

## 31. ACTIONS section with pseudocode

Use `ACTIONS` for procedural logic. Keep pseudocode readable and implementation-agnostic.

```ssdl
ACTIONS {
  submitLogin() {
    $submit_attempted := true

    validate $email
    validate $password

    if !$form_valid:
      set @invalid
      return

    set @loading
    $is_loading := true
    $error_msg := null

    emit login_submitted {
      source: $entry_source,
      email_present: $email.exists
    }

    response = await LoginAPI.login({
      email: trim($email),
      password: $password
    })

    $is_loading := false

    match response.status:
      200 => handleLoginSuccess(response)
      401 => handleInvalidCredentials()
      423 => handleLockedAccount()
      else => handleGenericLoginError(response)
  }
}
```

### 31.1 Pseudocode conventions

| Pattern | Meaning |
|---|---|
| `if condition:` | Conditional branch |
| `match value:` | Switch/case branch |
| `await` | Async operation |
| `return` | Stop current action |
| `set @state` | Change screen state |
| `$field := value` | Assign model value |
| `emit event_name { ... }` | Track event |
| `nav Destination` | Navigate |
| `validate $field` | Run validation rules |
| `recompute $field` | Recalculate derived value |

---

## 32. FLOW section

Use `FLOW` for event-driven behavior in a concise form.

```ssdl
FLOW {
  on screen.view do onScreenView()

  on input.change #email_input do {
    $error_msg := null
    validate $email
    recompute $form_valid
  }

  on tap #login_btn when $can_submit do submitLogin()

  on tap #forgot_link do nav ForgotPassword

  on keyboard.submit #password_input when $can_submit do submitLogin()
}
```

A flow line has this shape:

```ssdl
on <event> [target] [when <condition>] do <effect>
```

Examples:

```ssdl
on tap #retry_btn when @error do retryLastAction()
on api.success GetProfileAPI do set @loaded
on api.failure GetProfileAPI do set @error
on scroll.near_end #list when $has_next_page do loadNextPage()
```

---

## 33. API section

Use `API` to describe backend requests and responses used by the screen.

```ssdl
API {
  LoginAPI.login {
    request: POST /auth/login

    body: {
      email: String
      password: String
    }

    success 200: {
      token: Token
      refresh_token: Token
      user_id: ID
      expires_at: DateTime
    }

    errors: {
      400: invalid_request
      401: invalid_credentials
      423: account_locked
      429: rate_limited
      500: server_error
    }

    timeout_ms: 10000
    retry: none
  }
}
```

Recommended fields:

| Field | Meaning |
|---|---|
| `request` | HTTP method and endpoint |
| `params` | Path/query params |
| `headers` | Required headers |
| `body` | Request body |
| `success` | Success response shape |
| `errors` | Known error statuses |
| `timeout_ms` | Client timeout |
| `retry` | Retry behavior |
| `cache` | Cache behavior |
| `auth` | Token/session requirements |

---

## 34. NAVIGATION section

Use `NAVIGATION` for route transitions and stack behavior.

```ssdl
NAVIGATION {
  on login.success when $redirect_to.exists -> $redirect_to {
    replace_stack: true
  }

  on login.success when $redirect_to.empty -> Home {
    route: /home
    replace_stack: true
  }

  on tap #forgot_link -> ForgotPassword {
    route: /forgot-password
  }

  back_behavior {
    default: previous_screen
    when opened_from_session_expired: disabled
  }
}
```

Recommended navigation properties:

| Property | Meaning |
|---|---|
| `route` | Destination path |
| `params` | Destination params |
| `replace_stack` | Whether destination replaces history |
| `presentation` | `push`, `modal`, `sheet`, `replace`, `tab_switch` |
| `back_behavior` | Hardware/software back behavior |
| `deep_link` | Associated deep link |

---

## 35. ANALYTICS section

Use `ANALYTICS` to specify product tracking.

```ssdl
ANALYTICS {
  login_viewed {
    trigger: screen.view
    props: {
      source: $entry_source
    }
  }

  login_submitted {
    trigger: tap #login_btn
    props: {
      source: $entry_source
      email_present: $email.exists
    }
  }

  login_failed {
    trigger: LoginAPI.login.failure
    props: {
      error_code: response.status
    }
  }
}
```

Rules:

- Do not send passwords, raw tokens, secrets, or sensitive personal data.
- If emails or phone numbers are needed, specify hashing or redaction.
- Every critical CTA should have an analytics decision: tracked, intentionally not tracked, or inherited from global tracking.

Example privacy note:

```ssdl
ANALYTICS_PRIVACY {
  never_send: [$password, auth_token, refresh_token]
  email: hash_only
  user_id: allowed_after_auth
}
```

---

## 36. A11Y section

Use `A11Y` for accessibility requirements.

```ssdl
A11Y {
  screen_title: "Log In"

  focus_order: [
    #email_input,
    #password_input,
    #forgot_link,
    #login_btn,
    #signup_link
  ]

  screen_reader {
    #email_input: "Email address, required"
    #password_input: "Password, required, secure text field"
    #login_btn: "Log In button"
    #error_banner: announce_when_visible
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%

  keyboard {
    email_return: next #password_input
    password_return: submitLogin when $can_submit
  }
}
```

Recommended accessibility topics:

| Topic | What to specify |
|---|---|
| Screen title | What screen reader announces on entry |
| Focus order | Logical order of interactive elements |
| Labels | Screen-reader labels for inputs/actions |
| Error announcement | Whether errors are announced when shown |
| Touch targets | Minimum interactive area |
| Dynamic type | Text scaling support |
| Contrast | Contrast requirement or design-system token |
| Keyboard behavior | Return key and focus movement |
| Reduced motion | Behavior when animations are disabled |

---

## 37. ERRORS section

Use `ERRORS` for expected failures and recovery.

```ssdl
ERRORS {
  ERR-401 {
    when: LoginAPI.login returns 401
    ui: show #error_banner with copy.login.error.invalid_credentials
    recovery: user edits credentials and retries
  }

  ERR-423 {
    when: LoginAPI.login returns 423
    ui: show #error_banner with copy.login.error.account_locked
    recovery: user contacts support
  }

  ERR-NETWORK {
    when: network unavailable
    ui: show #error_banner with copy.common.error.network
    recovery: retry after network returns
  }
}
```

Recommended error categories:

```txt
validation
network
server
permission
authentication
authorization
rate_limit
timeout
conflict
not_found
empty_data
offline
unknown
```

---

## 38. ACCEPTANCE section

Use `ACCEPTANCE` for testable outcomes. Gherkin-style phrasing is recommended.

```ssdl
ACCEPTANCE {
  AC-01:
    Given user opens Login screen
    Then #email_input, #password_input, #login_btn, #forgot_link, and #signup_link are visible

  AC-02:
    Given $email is empty
    Then #login_btn is disabled

  AC-03:
    Given valid credentials
    When user taps #login_btn
    Then LoginAPI.login is called
    And the screen enters @loading

  AC-04:
    Given LoginAPI.login returns 401
    Then user sees "Email or password is incorrect."
    And user remains on Login screen
}
```

Recommended acceptance coverage:

- default render,
- primary happy path,
- each validation rule,
- each major business rule,
- each major error path,
- navigation paths,
- analytics events for critical actions,
- accessibility baseline.

---

## 39. OPEN_QUESTIONS section

Use this section only while the spec is not ready.

```ssdl
OPEN_QUESTIONS {
  Q-01: Should invalid credentials show a global banner or field-level error?
  Q-02: Should the login button be enabled when password has fewer than 8 characters?
}
```

A `ready` spec should have no unresolved open questions. If a question cannot be resolved yet, mark the spec as `status: review`, not `status: ready`.

---

## 40. Compact mode

Compact mode is useful for early drafts.

```ssdl
SCREEN Login v1
ROUTE /login auth:none

MODEL
  $email!: Email := ""
  $password!: String := ""
  $error_msg?: String
  $loading: Bool := false
  $valid ==> email($email) && len($password) >= 8
  $can_submit ==> $valid && !$loading

UI
  #screen: SafeArea size:w:screen h:screen
  #content: Scroll in:#screen pos:safe.top size:w:fill h:fill pad:lg behavior:scroll_when_keyboard_open
  #form: VStack in:#content pos:center align:stretch gap:md
  #email: Input "Email" in:#form bind:$email size:w:fill h:lg
  #password: Pwd "Password" in:#form bind:$password size:same_w(#email) h:lg
  #forgot: Link "Forgot password?" in:#form align:end -> ForgotPassword
  #error: Banner $error_msg in:#form show:$error_msg.exists
  #submit: Btn "Log In" in:#form size:w:fill h:lg enabled:$can_submit loading:@loading on:submitLogin()

VAL
  $email.empty => "Email is required"
  !$email.email => "Enter a valid email"
  $password.empty => "Password is required"
  len($password)<8 => "Password must be at least 8 characters"

FLOW
  view => emit login_viewed
  tap #submit when $can_submit => submitLogin()
  tap #forgot => nav ForgotPassword

ACTION submitLogin()
  if !$can_submit return
  set @loading
  res = await POST /auth/login { email:$email, password:$password }
  match res.status:
    200 => store res.token; emit login_success; nav Home
    401 => $error_msg="Email or password is incorrect."; set @error
    else => $error_msg="Something went wrong."; set @error

AC
  Given invalid form Then #submit disabled
  Given valid form When tap #submit Then call POST /auth/login
  Given 200 Then nav Home
  Given 401 Then show invalid credentials error
```

Compact mode can be expanded into full mode before engineering handoff.

---

## 41. Default mobile screen layout pattern

Most mobile screens can start with this structure.

```ssdl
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
    behavior: [scroll_when_keyboard_open, dismiss_keyboard_on_scroll]
    children: [#header, #body]
  }

  #header: VStack {
    in: #content
    pos: top.center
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
  }

  #overlay: Overlay {
    in: #screen
    layer: z:overlay
    visible_when: @loading or @modal
  }
}
```

---

## 42. Full example: Login screen

```ssdl
SCREEN Login v1

META {
  feature: Authentication
  owner: Growth/Auth Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-05-31
}

PURPOSE {
  Allow registered users to authenticate with email and password.
}

SCOPE {
  in:
    - Email/password login
    - Forgot password link
    - Signup link
    - Redirect after successful login

  out:
    - Social login
    - Passwordless login
    - Multi-factor authentication
}

ROUTE {
  path: /login
  type: screen
  auth: not_required
  params: {
    entry_source?: String
    redirect_to?: String
    opened_from_session_expired?: Boolean := false
  }
}

ACTORS {
  primary: RegisteredUser
  systems: [AuthAPI, AnalyticsService, SecureStorage]
}

ENTRY {
  - from: AppLaunch
    when: user.authenticated == false

  - from: SessionExpired
    when: token.expired == true

  - from: Signup
    when: user taps "Already have an account?"
}

EXIT {
  - to: Home
    when: login.success && $redirect_to.empty

  - to: $redirect_to
    when: login.success && $redirect_to.exists

  - to: ForgotPassword
    when: tap #forgot_link

  - to: Signup
    when: tap #signup_link
}

MODEL {
  $email!: Email := ""
  $password!: String := ""
  $remember_me: Boolean := false
  $entry_source?: String
  $redirect_to?: String
  $opened_from_session_expired: Boolean := false
  $error_msg?: String
  $submit_attempted: Boolean := false
  $is_loading: Boolean := false

  $email_valid ==> matchesEmail(trim($email))
  $password_valid ==> length($password) >= 8
  $form_valid ==> $email_valid && $password_valid
  $can_submit ==> $form_valid && !$is_loading
}

DATA {
  source: mixed

  read:
    - route_param: entry_source?
    - route_param: redirect_to?
    - route_param: opened_from_session_expired?
    - local: saved_email?

  write:
    - secure_storage: auth_token
    - secure_storage: refresh_token
    - analytics: login events
}

COPY {
  login.title: "Welcome back"
  login.subtitle: "Log in to continue"
  login.email_label: "Email"
  login.password_label: "Password"
  login.submit: "Log In"
  login.forgot_password: "Forgot password?"
  login.signup_prompt: "Don't have an account?"
  login.signup_link: "Create account"
  login.error.invalid_credentials: "Email or password is incorrect."
  login.error.account_locked: "Your account is locked. Contact support."
  login.error.rate_limited: "Too many attempts. Try again later."
  common.error.network: "Check your connection and try again."
  common.error.generic: "Something went wrong. Try again."
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#content, #loading_overlay]
  }

  #content: Scroll {
    in: #screen
    pos: safe.top
    size: w:fill h:fill
    pad: lg
    behavior: [scroll_when_keyboard_open, dismiss_keyboard_on_scroll]
    children: [#header, #form, #secondary_actions]
  }

  #header: VStack {
    in: #content
    pos: top.center
    align: center
    gap: xs
    size: w:fill h:hug
    children: [#logo, #title, #subtitle]
  }

  #logo: Img {
    in: #header
    pos: top.center
    size: w:xl h:hug
    visible_when: screen.size != compact
  }

  #title: Txt {
    in: #header
    text: copy.login.title
    pos: below(#logo, md)
    align: center
    size: w:fill h:hug
    style: heading_lg
  }

  #subtitle: Txt {
    in: #header
    text: copy.login.subtitle
    pos: below(#title, xs)
    align: center
    size: smaller(#title, 1)
    style: body_md
  }

  #form: VStack {
    in: #content
    pos: below(#header, xl)
    align: stretch
    gap: md
    size: w:fill h:hug
    children: [#email_input, #password_input, #forgot_link, #error_banner, #login_btn]
  }

  #email_input: Input {
    in: #form
    label: copy.login.email_label
    bind: $email
    keyboard: email
    autocomplete: email
    autocapitalize: none
    size: w:fill h:lg
    error: errorFor($email)
    on_blur: validate $email
    a11y: "Email address, required"
  }

  #password_input: Pwd {
    in: #form
    label: copy.login.password_label
    bind: $password
    autocomplete: password
    size: same_w(#email_input) h:lg
    error: errorFor($password)
    on_blur: validate $password
    on_submit: submitLogin() when $can_submit
    a11y: "Password, required, secure text field"
  }

  #forgot_link: Link {
    in: #form
    text: copy.login.forgot_password
    pos: below(#password_input, sm)
    align: end
    size: w:hug h:md
    on_tap: nav ForgotPassword
  }

  #error_banner: Banner {
    in: #form
    type: error
    text: $error_msg
    pos: below(#forgot_link, sm)
    size: w:fill h:wrap
    visible_when: $error_msg.exists
    a11y: announce_when_visible
  }

  #login_btn: Btn {
    in: #form
    text: copy.login.submit
    pos: below(#error_banner, md)
    size: w:fill h:lg
    enabled_when: $can_submit
    loading_when: @loading
    on_tap: submitLogin()
    a11y: "Log In"
  }

  #secondary_actions: HStack {
    in: #content
    pos: below(#form, lg)
    align: main:center cross:center
    gap: xs
    size: w:fill h:hug
    children: [#signup_prompt, #signup_link]
  }

  #signup_prompt: Txt {
    in: #secondary_actions
    text: copy.login.signup_prompt
    size: w:hug h:hug
  }

  #signup_link: Link {
    in: #secondary_actions
    text: copy.login.signup_link
    pos: right_of(#signup_prompt, xs)
    size: w:hug h:hug
    on_tap: nav Signup
  }

  #loading_overlay: Overlay {
    in: #screen
    layer: z:overlay
    visible_when: @loading
    children: [#loading_spinner]
  }

  #loading_spinner: Spinner {
    in: #loading_overlay
    pos: parent.center
    size: md
  }
}

STATES {
  @idle {
    trigger: screen.view
    ui: show form, hide #error_banner, disable #login_btn if !$form_valid
    allowed_actions: [editFields, tapForgotPassword, tapSignup]
  }

  @valid {
    trigger: $form_valid == true
    ui: enable #login_btn
    allowed_actions: [submitLogin, editFields, tapForgotPassword, tapSignup]
  }

  @invalid {
    trigger: $form_valid == false
    ui: disable #login_btn
    allowed_actions: [editFields, tapForgotPassword, tapSignup]
  }

  @loading {
    trigger: submitLogin.started
    ui: disable form, show loading spinner inside #login_btn and #loading_overlay
    allowed_actions: []
  }

  @error {
    trigger: submitLogin.failed
    ui: show #error_banner, enable form
    allowed_actions: [editFields, submitLogin, tapForgotPassword]
  }

  @success {
    trigger: submitLogin.succeeded
    ui: none
    allowed_actions: [navigate]
  }
}

VALIDATION {
  VAL-01: $email.empty => "Email is required"
  VAL-02: !$email.matches(email_regex) => "Enter a valid email"
  VAL-03: $password.empty => "Password is required"
  VAL-04: length($password) < 8 => "Password must be at least 8 characters"
}

VALIDATION_UI {
  show field error after:
    - field.blur
    - submit attempted

  clear field error when:
    - user edits field

  form_submit:
    - set $submit_attempted := true
    - show all field errors
}

BUSINESS_RULES {
  BR-01: when $form_valid == false => disable #login_btn

  BR-02: when $is_loading == true =>
    disable #email_input, #password_input, #login_btn, #forgot_link, #signup_link

  BR-03: when LoginAPI.login returns 401 =>
    $error_msg := copy.login.error.invalid_credentials

  BR-04: when LoginAPI.login returns 423 =>
    $error_msg := copy.login.error.account_locked

  BR-05: when LoginAPI.login returns 429 =>
    $error_msg := copy.login.error.rate_limited

  BR-06: when network unavailable =>
    $error_msg := copy.common.error.network

  BR-07: when login succeeds && $redirect_to.exists =>
    nav $redirect_to

  BR-08: when login succeeds && $redirect_to.empty =>
    nav Home
}

ACTIONS {
  onScreenView() {
    emit login_viewed {
      source: $entry_source
    }

    set @idle
  }

  submitLogin() {
    $submit_attempted := true

    validate $email
    validate $password

    if !$form_valid:
      set @invalid
      return

    set @loading
    $is_loading := true
    $error_msg := null

    emit login_submitted {
      source: $entry_source,
      email_present: $email.exists
    }

    response = await LoginAPI.login({
      email: trim($email),
      password: $password
    })

    $is_loading := false

    if response.status == 200:
      securelyStore("auth_token", response.body.token)
      securelyStore("refresh_token", response.body.refresh_token)

      emit login_success {
        method: "email_password"
      }

      set @success

      if $redirect_to.exists:
        nav $redirect_to
      else:
        nav Home

    else if response.status == 401:
      $error_msg := copy.login.error.invalid_credentials
      emit login_failed { error_code: 401 }
      set @error

    else if response.status == 423:
      $error_msg := copy.login.error.account_locked
      emit login_failed { error_code: 423 }
      set @error

    else if response.status == 429:
      $error_msg := copy.login.error.rate_limited
      emit login_failed { error_code: 429 }
      set @error

    else:
      $error_msg := copy.common.error.generic
      emit login_failed { error_code: response.status }
      set @error
  }
}

FLOW {
  on screen.view do onScreenView()

  on input.change #email_input do {
    $error_msg := null
    validate $email
    recompute $form_valid
  }

  on input.change #password_input do {
    $error_msg := null
    validate $password
    recompute $form_valid
  }

  on tap #login_btn when $can_submit do submitLogin()

  on tap #forgot_link do nav ForgotPassword

  on tap #signup_link do nav Signup

  on keyboard.submit #password_input when $can_submit do submitLogin()
}

API {
  LoginAPI.login {
    request: POST /auth/login

    body: {
      email: String
      password: String
    }

    success 200: {
      token: Token
      refresh_token: Token
      user_id: ID
      expires_at: DateTime
    }

    errors: {
      400: invalid_request
      401: invalid_credentials
      423: account_locked
      429: rate_limited
      500: server_error
    }

    timeout_ms: 10000
    retry: none
  }
}

NAVIGATION {
  on login.success when $redirect_to.exists -> $redirect_to {
    replace_stack: true
  }

  on login.success when $redirect_to.empty -> Home {
    route: /home
    replace_stack: true
  }

  on tap #forgot_link -> ForgotPassword {
    route: /forgot-password
  }

  on tap #signup_link -> Signup {
    route: /signup
  }

  back_behavior {
    default: previous_screen
    when $opened_from_session_expired == true: disabled
  }
}

ANALYTICS {
  login_viewed {
    trigger: screen.view
    props: {
      source: $entry_source
    }
  }

  login_submitted {
    trigger: tap #login_btn
    props: {
      source: $entry_source
      email_present: $email.exists
    }
  }

  login_success {
    trigger: LoginAPI.login.success
    props: {
      method: "email_password"
    }
  }

  login_failed {
    trigger: LoginAPI.login.failure
    props: {
      error_code: response.status
    }
  }

  forgot_password_tapped {
    trigger: tap #forgot_link
    props: {
      source: "login"
    }
  }

  signup_tapped {
    trigger: tap #signup_link
    props: {
      source: "login"
    }
  }
}

ANALYTICS_PRIVACY {
  never_send: [$password, auth_token, refresh_token]
  email: hash_only
  user_id: allowed_after_auth
}

A11Y {
  screen_title: "Log In"

  focus_order: [
    #email_input,
    #password_input,
    #forgot_link,
    #login_btn,
    #signup_link
  ]

  screen_reader {
    #email_input: "Email address, required"
    #password_input: "Password, required, secure text field"
    #login_btn: "Log In button"
    #error_banner: announce_when_visible
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  reduced_motion: no_required_motion

  keyboard {
    email_return: next #password_input
    password_return: submitLogin when $can_submit
  }
}

ERRORS {
  ERR-401 {
    when: LoginAPI.login returns 401
    ui: show #error_banner with copy.login.error.invalid_credentials
    recovery: user edits credentials and retries
  }

  ERR-423 {
    when: LoginAPI.login returns 423
    ui: show #error_banner with copy.login.error.account_locked
    recovery: user contacts support
  }

  ERR-429 {
    when: LoginAPI.login returns 429
    ui: show #error_banner with copy.login.error.rate_limited
    recovery: user waits before retrying
  }

  ERR-NETWORK {
    when: network unavailable
    ui: show #error_banner with copy.common.error.network
    recovery: retry after network returns
  }

  ERR-TIMEOUT {
    when: LoginAPI.login times out
    ui: show #error_banner with copy.common.error.generic
    recovery: user retries
  }
}

ACCEPTANCE {
  AC-01:
    Given user opens Login screen
    Then #email_input, #password_input, #login_btn, #forgot_link, and #signup_link are visible

  AC-02:
    Given $email is empty
    Then #login_btn is disabled

  AC-03:
    Given $email is invalid
    When user leaves #email_input
    Then user sees "Enter a valid email"

  AC-04:
    Given $password has fewer than 8 characters
    When user leaves #password_input
    Then user sees "Password must be at least 8 characters"

  AC-05:
    Given $email and $password are valid
    Then #login_btn is enabled

  AC-06:
    Given valid credentials
    When user taps #login_btn
    Then LoginAPI.login is called
    And the screen enters @loading

  AC-07:
    Given LoginAPI.login returns 200
    Then auth tokens are stored securely
    And user is navigated to Home or $redirect_to

  AC-08:
    Given LoginAPI.login returns 401
    Then user sees "Email or password is incorrect."
    And user remains on Login screen

  AC-09:
    Given user taps #forgot_link
    Then user is navigated to ForgotPassword

  AC-10:
    Given screen reader is enabled
    Then fields, buttons, errors, and navigation links are announced correctly
}
```

---

## 43. UI directive vocabulary reference

### 43.1 Positions

```txt
top
bottom
left
right
center
top.left
top.center
top.right
middle.left
middle.center
middle.right
bottom.left
bottom.center
bottom.right
screen.*
parent.*
safe.*
content.*
keyboard.*
below(#id)
below(#id, spacing)
above(#id)
left_of(#id)
right_of(#id)
before(#id)
after(#id)
between(#a, #b)
near(#id)
inside(#id, anchor)
overlay(#id, anchor)
sticky(anchor)
floating(anchor)
```

### 43.2 Sizes

```txt
xxs
xs
sm
md
lg
xl
xxl
hug
wrap
fill
full
screen
content
w:fill
w:hug
w:wrap
w:content
w:full
w:screen
h:fill
h:hug
h:wrap
h:content
h:sm
h:lg
same(#id)
same_w(#id)
same_h(#id)
smaller(#id)
smaller(#id, n)
larger(#id)
larger(#id, n)
half_of(#id)
third_of(#id)
min(a, b)
max(a, b)
```

### 43.3 Alignment

```txt
start
center
end
stretch
main:start
main:center
main:end
main:space_between
main:space_around
cross:start
cross:center
cross:end
cross:stretch
align_to(#id.left)
align_to(#id.right)
align_to(#id.center)
baseline_of(#id)
```

### 43.4 Spacing

```txt
none
xxs
xs
sm
md
lg
xl
xxl
gap:<token>
pad:<token>
margin:<token>
inset:<token>
pad: top:<token> right:<token> bottom:<token> left:<token>
margin: top:<token> bottom:<token>
inset: bottom:safe
```

### 43.5 Layers

```txt
above(#id)
below(#id)
z:0
z:1
z:overlay
z:modal
z:toast
```

### 43.6 Behaviors

```txt
safe_area_aware
scroll_when_keyboard_open
avoid_keyboard
dismiss_keyboard_on_scroll
collapse_on_small_screen
stack_on_small_screen
hide_on_compact
sticky_on_scroll
pin_footer_on_tall_screen
preserve_scroll_position
pull_to_refresh
```

---

## 44. Ambiguity and conflict-resolution rules

Use these rules when the spec contains overlapping directives.

| Situation | Resolution |
|---|---|
| `in:` parent conflicts with parent `children` list | The explicit `in:` value wins; update the parent `children` list during review. |
| Component has no `in:` | It is assumed to be a root child of `#screen` only if it appears in `#screen.children`; otherwise it is invalid. |
| `visible_when` and `hidden_when` both present | `hidden_when` wins if both evaluate true; prefer using only one. |
| General `size` and axis-specific `w:`/`h:` conflict | Axis-specific values win. |
| `pos` conflicts with container ordering | Container child order wins for stack/list containers; `pos` is treated as hint. |
| `enabled_when` conflicts with `@loading` state | Loading disables interactive controls unless explicitly overridden. |
| `COPY` key missing | Treat as a spec error before engineering handoff. |
| UI event and FLOW both define same action | They should match. If they differ, `FLOW` is canonical for behavior, UI event is a convenience annotation. |
| API error listed but no UI error behavior | Add an `ERRORS` entry or explicitly mark as handled globally. |
| Analytics event references sensitive data | Remove, hash, or redact it before approval. |

---

## 45. Completeness checklist

Use this before marking a screen spec `ready`.

### 45.1 Identity and scope

- [ ] Screen has a stable `SCREEN` name and version.
- [ ] `META.status` is correct.
- [ ] `PURPOSE` is clear.
- [ ] `SCOPE.in` and `SCOPE.out` prevent accidental feature creep.

### 45.2 Routing and navigation

- [ ] Route path is defined.
- [ ] Required route params are marked with `!`.
- [ ] Optional route params are marked with `?`.
- [ ] Entry points are listed.
- [ ] Exit points are listed.
- [ ] Back behavior is specified.
- [ ] Deep links are included if relevant.

### 45.3 Data and model

- [ ] All UI-bound fields exist in `MODEL`.
- [ ] Derived fields are defined with `==>`.
- [ ] Defaults are defined for fields that need them.
- [ ] Data sources are listed in `DATA.read`.
- [ ] Writes/storage effects are listed in `DATA.write`.

### 45.4 UI and layout

- [ ] Every UI component has a unique `#id`.
- [ ] Every non-root component has an `in:` parent.
- [ ] Parent `children` lists are consistent with child `in:` values.
- [ ] Critical layout intent uses `pos`, `align`, `size`, and spacing directives.
- [ ] Keyboard behavior is specified for form screens.
- [ ] Loading, empty, error, and success states are represented where relevant.

### 45.5 Logic and flow

- [ ] User events are represented in `FLOW`.
- [ ] Complex behavior has pseudocode in `ACTIONS`.
- [ ] Business rules are testable and referenced by behavior.
- [ ] Async behavior includes loading and failure handling.
- [ ] State transitions are clear.

### 45.6 API and errors

- [ ] API request shape is defined.
- [ ] API success response shape is defined.
- [ ] Known error statuses are defined.
- [ ] Each major API error has a UI response and recovery path.
- [ ] Timeout/network/offline behavior is specified where relevant.

### 45.7 Copy, analytics, accessibility, QA

- [ ] User-facing strings are listed in `COPY` or intentionally inline.
- [ ] Analytics events include trigger and properties.
- [ ] Sensitive analytics data is excluded, hashed, or redacted.
- [ ] Accessibility focus order is listed.
- [ ] Screen reader labels are included for key elements.
- [ ] Acceptance criteria cover happy path, validations, errors, navigation, and accessibility.

---

## 46. Linting rules for automated review

These rules can be used by a script, AI reviewer, or human reviewer.

```txt
LINT-001: Every component ID must be unique.
LINT-002: Every referenced component ID must exist.
LINT-003: Every referenced model field must exist in MODEL.
LINT-004: Every referenced COPY key must exist in COPY.
LINT-005: Every required route param must be consumed, passed onward, or intentionally ignored.
LINT-006: Every API error status must have an ERRORS entry or global handler.
LINT-007: Every primary action must have at least one acceptance criterion.
LINT-008: Every form field must have validation or be explicitly marked no_validation.
LINT-009: Every loading async action must specify a loading state.
LINT-010: Every critical navigation path must appear in NAVIGATION and ACCEPTANCE.
LINT-011: Every interactive component must have an accessibility label or inherit one from visible text.
LINT-012: Every analytics event must avoid prohibited sensitive fields.
LINT-013: A ready spec must have no unresolved OPEN_QUESTIONS.
LINT-014: UI child-parent references must be internally consistent.
LINT-015: Visibility/enabled/loading conditions must reference valid fields or states.
```

---

## 47. Review pass: completeness, ambiguity, and gap resolution

A final review pass was applied to this specification. The findings below were resolved in the version of the spec you are reading.

| Finding | Risk | Resolution applied |
|---|---|---|
| UI directives could be confused with exact pixel constraints. | Teams might over-specify implementation details. | Defined positioning, sizing, and spacing as semantic hints, not exact coordinates. |
| Parent/child relationships could be ambiguous when both `in:` and `children` are used. | Component tree could become inconsistent. | Added conflict-resolution rule: explicit `in:` wins, and parent `children` should be updated. |
| `pos` inside stack containers could imply absolute positioning. | Designers and engineers could interpret layout differently. | Added rule: container order wins for stack/list containers; `pos` remains a hint. |
| Sizing tokens lacked clear interpretation. | `lg`, `hug`, and `fill` could be interpreted inconsistently. | Added token meaning table and axis-specific examples. |
| Relative sizing functions like `smaller(#id)` lacked precedence rules. | Conflicts with `w:`/`h:` could cause ambiguity. | Added sizing conflict rule: axis-specific values win. |
| Visibility and enabled state could conflict during loading. | User could tap controls during async operations. | Added rule: loading disables interactive controls unless explicitly overridden. |
| UI event handlers and `FLOW` could duplicate behavior. | Divergent action definitions could appear. | Added rule: `FLOW` is canonical; component-level events are convenience annotations. |
| API errors could be listed without UI handling. | QA would miss failure behavior. | Added lint rule requiring `ERRORS` entry or global handler for each API error. |
| Analytics could accidentally include sensitive data. | Privacy/security risk. | Added analytics privacy section and lint rule. |
| Accessibility could be underspecified. | Screen could ship without screen-reader or focus behavior. | Added required A11Y topics and acceptance coverage guidance. |
| Route params could be declared but unused. | Redirect and entry-source logic could be lost. | Added lint rule for required route param usage. |
| Open questions could remain in a `ready` spec. | False readiness signal. | Added rule: ready specs must have no unresolved open questions. |
| Compact mode could be mistaken for production-complete mode. | Insufficient handoff detail. | Clarified compact mode should be expanded before engineering handoff. |
| Compact aliases such as `VAL`, `ACTION`, `auth:none`, `show:`, and `enabled:` were used before being formally mapped. | Readers could treat compact notation as separate syntax. | Added a DDL alias layer mapping compact aliases to their full section names and directives. |
| Copy keys could be missing. | Implementation could use inconsistent strings. | Added `COPY` section guidance and lint rule. |
| Edge states such as offline, timeout, and rate limit could be omitted. | Incomplete error handling. | Added recommended error categories and login examples for timeout/network/rate limit. |

No unresolved gaps remain in this specification. Teams may still customize token names, component taxonomy, or lint rules to match their design system.

---

## 48. Recommended adoption workflow

1. Draft the screen in compact mode.
2. Expand `MODEL`, `UI`, `FLOW`, and `ACTIONS`.
3. Add `VALIDATION`, `BUSINESS_RULES`, `API`, `ERRORS`, and `NAVIGATION`.
4. Add `ANALYTICS` and `A11Y` before handoff.
5. Write `ACCEPTANCE` criteria.
6. Run the completeness checklist.
7. Resolve `OPEN_QUESTIONS`.
8. Mark `META.status: ready`.

---

## 49. Minimal production template

```ssdl
SCREEN <ScreenName> v1

META {
  feature: <FeatureName>
  owner: <Team>
  platform: all
  priority: P0|P1|P2
  status: draft
}

PURPOSE {
  <Why this screen exists.>
}

SCOPE {
  in:
    - <Included behavior>
  out:
    - <Excluded behavior>
}

ROUTE {
  path: /<route>
  type: screen
  auth: required|not_required|optional
  params: { }
}

ENTRY {
  - from: <Source>
    when: <condition>
}

EXIT {
  - to: <Destination>
    when: <condition>
}

MODEL {
  $field!: Type := default
  $optional?: Type
  $computed ==> expression
}

DATA {
  source: local|remote|mixed|none
  read:
    - <source>
  write:
    - <destination>
}

COPY {
  screen.title: "<Title>"
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#content]
  }

  #content: Scroll {
    in: #screen
    pos: safe.top
    size: w:fill h:fill
    pad: lg
    behavior: scroll_when_keyboard_open
  }
}

STATES {
  @idle { trigger: screen.view }
  @loading { trigger: async.started }
  @error { trigger: async.failed }
  @success { trigger: async.succeeded }
}

VALIDATION {
  VAL-01: <condition> => "<message>"
}

BUSINESS_RULES {
  BR-01: when <condition> => <effect>
}

ACTIONS {
  primaryAction() {
    if <guard>:
      return

    set @loading
    response = await <API_CALL>

    match response.status:
      200 => set @success
      else => set @error
  }
}

FLOW {
  on screen.view do set @idle
  on tap #primary_btn when <condition> do primaryAction()
}

API {
  ApiName.method {
    request: METHOD /path
    success 200: { }
    errors: { }
  }
}

NAVIGATION {
  on <event> -> <Destination> { route: /path }
}

ANALYTICS {
  event_name {
    trigger: <event>
    props: { }
  }
}

A11Y {
  screen_title: "<Title>"
  focus_order: []
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
}

ERRORS {
  ERR-001 {
    when: <condition>
    ui: <effect>
    recovery: <recovery path>
  }
}

ACCEPTANCE {
  AC-01:
    Given <context>
    When <action>
    Then <expected result>
}
```

---

## 50. Closing recommendation

Use SSDL as a shared contract. Keep visual design details in your design tool, but use SSDL to make the behavior, data, layout intent, state transitions, edge cases, analytics, accessibility, and QA expectations explicit.

For most production mobile screens, the best balance is:

```txt
Markdown wrapper
+ SSDL sections
+ semantic UI directives
+ pseudocode actions
+ API contracts
+ Gherkin-style acceptance criteria
+ review checklist
```

