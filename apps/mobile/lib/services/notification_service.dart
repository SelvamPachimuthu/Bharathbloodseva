import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';

import 'dart:io' show Platform;

import '../core/api_client.dart';

/// Firebase Cloud Messaging registration.
///
/// Needs `google-services.json` (Android) / `GoogleService-Info.plist` (iOS),
/// normally generated with `flutterfire configure`. Failures are non-fatal so
/// the rest of the app works without push configured.
class NotificationService {
  Future<void> initialize(ApiClient api) async {
    try {
      await Firebase.initializeApp();
      final messaging = FirebaseMessaging.instance;
      await messaging.requestPermission(alert: true, badge: true, sound: true);

      final token = await messaging.getToken();
      if (token != null) {
        await api.post('/notifications/device-tokens', body: {
          'token': token,
          'platform': Platform.isIOS ? 'ios' : 'android',
        });
      }

      messaging.onTokenRefresh.listen((refreshed) async {
        try {
          await api.post('/notifications/device-tokens', body: {
            'token': refreshed,
            'platform': Platform.isIOS ? 'ios' : 'android',
          });
        } catch (error) {
          debugPrint('Token refresh registration failed: $error');
        }
      });

      FirebaseMessaging.onMessage.listen((message) {
        debugPrint('Push received: ${message.notification?.title}');
      });
    } catch (error) {
      debugPrint('Push notifications not configured: $error');
    }
  }
}
