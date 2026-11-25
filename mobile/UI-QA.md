# Android redesign verification

The results below apply to the redesign. Previous APK results do not establish acceptance for this revision.

| Check | Status |
|---|---|
| Secondary text on background and surface | Tested by contrast calculation, 5.69:1 and 6.14:1 |
| Samsung Galaxy A9 installation and navigation | Not tested on the redesign |
| Small 360×640 Android emulator | Not tested. No configured AVD found |
| 0.85× and 1.3× font scale with largest display size | Not tested |
| TalkBack focus, error announcements, reduced motion | Not tested |
| Offline, reconnection and slow network | Not tested |
| Invalid password, valid login, expired session and logout | Not tested on redesign |
| Capture photo, accept, attach, leave action, reopen evidence | Not tested |
| Choose photo, choose PDF, retry interrupted upload, browse PDF pages | Not tested |
| Deny microphone permission and continue with typed summary | Not tested |
| Keyboard overlap in sign-in, capture and action sheets | Not tested |
| Customer names over 60 characters and 200 visible customers | Not tested |
| React DevTools render profile and startup timings | Not tested |
| Kill app during draft, reopen, save once, discard explicitly | Not tested |

Automated verification: mobile typecheck and lint passed. Jest / React Native Testing Library: six passing cases covering past, current and future due dates, required fields, picker selection/change and no-match UI. Expo autolinking resolves WorkspaceDeviceModule on Android.
