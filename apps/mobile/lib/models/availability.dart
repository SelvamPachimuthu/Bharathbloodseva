class AvailabilityBucket {
  const AvailabilityBucket({
    required this.cityId,
    required this.cityName,
    required this.bloodGroup,
    required this.component,
    required this.availableUnits,
    required this.facilityCount,
    required this.freshnessStatus,
    this.dataFreshnessAt,
  });

  final String cityId;
  final String cityName;
  final String bloodGroup;
  final String component;
  final int availableUnits;
  final int facilityCount;
  final String freshnessStatus;
  final String? dataFreshnessAt;

  factory AvailabilityBucket.fromJson(Map<String, dynamic> json) => AvailabilityBucket(
        cityId: json['cityId'] as String,
        cityName: json['cityName'] as String,
        bloodGroup: json['bloodGroup'] as String,
        component: json['component'] as String,
        availableUnits: json['availableUnits'] as int? ?? 0,
        facilityCount: json['facilityCount'] as int? ?? 0,
        freshnessStatus: json['freshnessStatus'] as String? ?? 'UNKNOWN',
        dataFreshnessAt: json['dataFreshnessAt'] as String?,
      );
}

class FacilityAvailability {
  const FacilityAvailability({
    required this.facilityId,
    required this.facilityName,
    required this.cityName,
    required this.pinCode,
    required this.phone,
    required this.bloodGroup,
    required this.component,
    required this.availableUnits,
    required this.freshnessStatus,
    this.emergencyPhone,
    this.dataFreshnessAt,
  });

  final String facilityId;
  final String facilityName;
  final String cityName;
  final String pinCode;
  final String phone;
  final String? emergencyPhone;
  final String bloodGroup;
  final String component;
  final int availableUnits;
  final String freshnessStatus;
  final String? dataFreshnessAt;

  factory FacilityAvailability.fromJson(Map<String, dynamic> json) => FacilityAvailability(
        facilityId: json['facilityId'] as String,
        facilityName: json['facilityName'] as String,
        cityName: json['cityName'] as String,
        pinCode: json['pinCode'] as String? ?? '',
        phone: json['phone'] as String? ?? '',
        emergencyPhone: json['emergencyPhone'] as String?,
        bloodGroup: json['bloodGroup'] as String,
        component: json['component'] as String,
        availableUnits: json['availableUnits'] as int? ?? 0,
        freshnessStatus: json['freshnessStatus'] as String? ?? 'UNKNOWN',
        dataFreshnessAt: json['dataFreshnessAt'] as String?,
      );
}
