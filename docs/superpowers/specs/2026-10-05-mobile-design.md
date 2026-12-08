# Ombor mobile app

User requested immediate implementation using the supplied website as the initial design. Targets Android and iOS; deliver a standalone Android APK first. UI languages Uzbek Latin (default) and Russian; money in whole UZS.

## Architecture
React Native with Expo and TypeScript in `mobile/`, separate from the supplied Next.js reference. Connect to https://ombor.me/api. Persist the native session cookie in device-secure storage; never store passwords. Restore identity through auth/me. No browser-only cookie assumptions. Native HTTP transport must expose Set-Cookie and send the session explicitly. Clear store data on expiry/signout. Permissions derive from user.role and store.storeRole.

## Screens
Login and new-store registration; inventory search and variant details; add stock with metadata-backed fields, size quantities, pairs/boxes and photos; product details/image editing; article-wide prices; complete pair and box stock correction; box opening and stock-addition cancellation; sale form with explicit box-opening confirmation; dated sales history and manager cancellation; store name/photo settings and language selection. Null store shows an access state. No invented password reset, invitations, store switching or payments.

## Rules
Use variant IDs for list keys and variant writes. Preserve images on edit. Zero stock remains visible. DELETE clears loose inventory, not catalogue. Whole UZS only. Box revenue is already total; box cost multiplies by quantity. Exclude cancelled sales. Never automatically retry writes, disable duplicate submissions, and refresh after mutations. Pair and box replacement forms explicitly describe their scope. Fetch enums from meta. Dates use local calendar values rather than UTC conversion.

## Design and quality
Light slate background, white rounded cards, blue primary actions and green sale actions, adapting the reference. Touch-friendly controls and bottom navigation. Show loading, retry, empty, validation, permission and expired-session states. Tests cover financial/permission/validation rules and HTTP behavior. Typecheck and bundle both platforms. Attempt local Android SDK setup and build; no cloud upload/account creation without explicit scope. iOS code support does not imply an iOS device test on Windows.
