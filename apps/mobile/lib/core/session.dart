import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import 'api_client.dart';

/// Authenticated session. The token lives in secure storage; profile fields
/// come from `GET /auth/me`.
class Session extends ChangeNotifier {
  Session({required this.api});

  final ApiClient api;
  final FlutterSecureStorage _storage = const FlutterSecureStorage();
  static const _tokenKey = 'rs_token';

  Map<String, dynamic>? user;
  bool restoring = true;

  bool get isLoggedIn => api.token != null;

  Future<void> restore() async {
    try {
      final token = await _storage.read(key: _tokenKey);
      if (token != null && token.isNotEmpty) {
        api.token = token;
        await loadMe();
      }
    } catch (_) {
      api.token = null;
      await _storage.delete(key: _tokenKey);
    } finally {
      restoring = false;
      notifyListeners();
    }
  }

  /// Development sign-in against the seeded identities. Production uses the
  /// central identity provider's OIDC flow.
  Future<void> signInDev(String centralUserId, {String? email, String? name}) async {
    final result = await api.post(
      '/auth/dev-token',
      auth: false,
      body: {
        'centralUserId': centralUserId,
        if (email != null) 'email': email,
        if (name != null) 'name': name,
      },
    ) as Map<String, dynamic>;
    final token = result['accessToken'] as String;
    api.token = token;
    await _storage.write(key: _tokenKey, value: token);
    await loadMe();
  }

  Future<void> loadMe() async {
    final me = await api.get('/auth/me');
    user = (me as Map).cast<String, dynamic>();
    notifyListeners();
  }

  List<String> get roles => (user?['roles'] as List? ?? const []).cast<String>();

  List<Map<String, dynamic>> get memberships =>
      (user?['memberships'] as List? ?? const [])
          .map((entry) => (entry as Map).cast<String, dynamic>())
          .toList();

  String? facilityForRoles(List<String> roleNames) {
    for (final membership in memberships) {
      if (membership['facilityId'] != null && roleNames.contains(membership['role'])) {
        return membership['facilityId'] as String;
      }
    }
    return null;
  }

  Future<void> signOut() async {
    await _storage.delete(key: _tokenKey);
    api.token = null;
    user = null;
    notifyListeners();
  }
}
