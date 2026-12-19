class Facility {
  const Facility({
    required this.id,
    required this.name,
    required this.kind,
    required this.cityId,
    required this.cityName,
    required this.addressLine,
    required this.pinCode,
    required this.phone,
    required this.verificationStatus,
    this.emergencyPhone,
    this.services = const [],
    this.freshnessStatus,
    this.dataFreshnessAt,
    this.latitude,
    this.longitude,
    this.hasBloodStorage = false,
  });

  final String id;
  final String name;
  final String kind; // blood-bank | hospital
  final String cityId;
  final String cityName;
  final String addressLine;
  final String pinCode;
  final String phone;
  final String? emergencyPhone;
  final String verificationStatus;
  final List<String> services;
  final String? freshnessStatus;
  final String? dataFreshnessAt;
  final double? latitude;
  final double? longitude;
  final bool hasBloodStorage;

  factory Facility.fromJson(Map<String, dynamic> json, {required String kind}) {
    final city = (json['city'] as Map?)?.cast<String, dynamic>();
    double? coordinate(Object? value) => value == null ? null : double.tryParse(value.toString());
    return Facility(
      id: json['id'] as String,
      name: json['name'] as String,
      kind: kind,
      cityId: json['cityId'] as String,
      cityName: city?['name'] as String? ?? '',
      addressLine: json['addressLine'] as String? ?? '',
      pinCode: json['pinCode'] as String? ?? '',
      phone: json['phone'] as String? ?? '',
      emergencyPhone: json['emergencyPhone'] as String?,
      verificationStatus: json['verificationStatus'] as String? ?? 'VERIFIED',
      services: (json['services'] as List? ?? const []).cast<String>(),
      freshnessStatus: json['freshnessStatus'] as String?,
      dataFreshnessAt: json['dataFreshnessAt'] as String?,
      latitude: coordinate(json['latitude']),
      longitude: coordinate(json['longitude']),
      hasBloodStorage: json['hasBloodStorage'] as bool? ?? false,
    );
  }

  String get fullAddress => '$addressLine, $cityName – $pinCode';
}
