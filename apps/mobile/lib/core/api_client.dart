import 'dart:convert';

import 'package:http/http.dart' as http;

class ApiException implements Exception {
  ApiException(this.statusCode, this.message);

  final int statusCode;
  final String message;

  @override
  String toString() => message;
}

/// Thin HTTP client for the RaktaSetu API.
///
/// The bearer token is the central SaaS identity token. In production it is
/// obtained via OIDC + PKCE and refreshed by the identity SDK.
class ApiClient {
  ApiClient({required this.baseUrl});

  final String baseUrl;
  final http.Client _client = http.Client();
  String? token;

  Uri _uri(String path, [Map<String, String>? query]) {
    final uri = Uri.parse('$baseUrl$path');
    if (query == null || query.isEmpty) return uri;
    return uri.replace(queryParameters: {...uri.queryParameters, ...query});
  }

  Map<String, String> _headers(bool auth) => {
        'Content-Type': 'application/json',
        if (auth && token != null) 'Authorization': 'Bearer $token',
      };

  Future<dynamic> get(String path, {Map<String, String>? query, bool auth = true}) async {
    final response = await _client.get(_uri(path, query), headers: _headers(auth));
    return _decode(response);
  }

  Future<dynamic> post(String path, {Map<String, dynamic>? body, bool auth = true}) async {
    final response = await _client.post(
      _uri(path),
      headers: _headers(auth),
      body: jsonEncode(body ?? const <String, dynamic>{}),
    );
    return _decode(response);
  }

  Future<dynamic> patch(String path, {Map<String, dynamic>? body}) async {
    final response = await _client.patch(
      _uri(path),
      headers: _headers(true),
      body: jsonEncode(body ?? const <String, dynamic>{}),
    );
    return _decode(response);
  }

  Future<dynamic> delete(String path, {Map<String, dynamic>? body}) async {
    final request = http.Request('DELETE', _uri(path))
      ..headers.addAll(_headers(true))
      ..body = jsonEncode(body ?? const <String, dynamic>{});
    final streamed = await _client.send(request);
    return _decode(await http.Response.fromStream(streamed));
  }

  dynamic _decode(http.Response response) {
    if (response.statusCode >= 200 && response.statusCode < 300) {
      if (response.body.isEmpty) return null;
      return jsonDecode(response.body);
    }

    var message = response.reasonPhrase ?? 'Request failed';
    try {
      final decoded = jsonDecode(response.body);
      if (decoded is Map && decoded['message'] != null) {
        final raw = decoded['message'];
        message = raw is List ? raw.join(', ') : raw.toString();
      }
    } catch (_) {
      // Keep the HTTP reason phrase.
    }
    throw ApiException(response.statusCode, message);
  }
}
