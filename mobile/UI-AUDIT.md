# Android redesign audit

The two Expo Router screen files both render App.tsx. The layout renders a Slot. Workspace owns authentication, data, forms, reminders, evidence and navigation together.

| View | Current UI and gaps |
|---|---|
| Sign in | Direct work email and password. Missing keyboard submission, password visibility, branded fonts and differentiated network feedback. |
| Home | Capture, two counts, meetings, customers. Literal backslash-n, empty meeting heading, no urgent hero, greeting, date or stat filters. |
| Customers | Name search and cards. Missing function filtering, no-match state, interaction metadata and virtualization. |
| Brief | Commitments and five feedback cards. Missing trend, appreciation, concerns, expandable timeline and pinned capture. |
| Capture sheet | Summary first, expanded customer list, typed date and sentiment chips. Missing required details, persistence, discard confirmation and pinned save. |
| Actions | Open list only, subdued due labels, full-width evidence buttons. Missing filters, integrated evidence and owner avatars. |
| Update sheet | Shares capture shell and summary/dictation controls. Missing evidence tiles and inline closure validation. |
| Evidence selector | Platform alert, camera/library/file. Upload and record update are separate; no progress, retry or reopening UI. Camera error observed previously; cause unverified. |
| Alerts | Flat list, reminder enable button and sign-out. Missing grouping, read state, reminder toggle and account sheet. |
| Shell | Header shows brand and name. Text-only tabs. Missing shared loading, offline and retry states. |

Inline styles in App.tsx: button disabled opacity, secondary label color, field container gap and margin, multiline input height and alignment, keyboard containers (twice), overdue number color, conditional tab label color/weight/size, customer option label color. The two shared route exports duplicate no layout logic. Repeated patterns include card title/metadata rendering, selection chips, keyboard/scroll form shells and stat tiles.

Hard-coded colors: #183a3a, #647877, #128576, #f4f7f5, #dce7e2, #b74c3e, #e5f1ec, #a33c30, #fff0ed, #d9eee5 and white. Style numbers include spacing 5/6/7/8/9/10/12/13/14/18/22/30, font sizes 11/12/13/15/16/17/19/31/32, line heights 20/24/38, radius 9/10/12/16, tracking -0.9/1.4/2, border 1, input/button minimum 48, multiline minimum 110, opacity 0.5. Components use system weights 600/700/800.

Keep route entry points. Place design values in src/theme, reusable primitives in src/components, task views in src/screens, request and draft lifecycle in src/hooks, pure date and selection logic in src/utils, and tests in mobile/__tests__. Existing APIs remain authoritative.
