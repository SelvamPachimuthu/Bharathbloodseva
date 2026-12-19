# RaktaSetu Mobile

Flutter application for Android and iOS. It consumes the RaktaSetu API
(`apps/api`) using the central SaaS identity token.

## Features

- Blood search by city, blood group and component
- City-wise availability with data-freshness indicators
- Emergency request creation and tracking
- Donor registration, consent settings and donation history
- Blood bank and hospital directories
- Notifications and profile management

## Run

```bash
# 1. Generate platform runners once (Android/iOS folders are tool-generated)
flutter create --platforms=android,ios --org in.raktasetu .

# 2. Configure Firebase (push notifications)
flutterfire configure

# 3. Install dependencies and run
flutter pub get
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:4000/api/v1
```

`10.0.2.2` is the Android emulator host loopback. Use your machine LAN IP for a
physical device and `http://localhost:4000/api/v1` for the iOS simulator.

## Sign in

Development builds show seeded identities (same as the web login). In
production the app opens the central identity service with OIDC + PKCE
(`flutter_appauth`) and stores the refresh token in secure storage.

## Notes

- Tokens are stored with `flutter_secure_storage`, never in plain preferences.
- Push registration sends the FCM token to `POST /notifications/device-tokens`.
- The app never displays a compatibility decision; it always points to the
  hospital blood bank for final confirmation.
