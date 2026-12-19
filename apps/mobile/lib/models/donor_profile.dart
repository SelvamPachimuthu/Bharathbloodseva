class DonorConsent {
  const DonorConsent({required this.scope, required this.granted, this.updatedAt});

  final String scope;
  final bool granted;
  final String? updatedAt;

  factory DonorConsent.fromJson(Map<String, dynamic> json) => DonorConsent(
        scope: json['scope'] as String,
        granted: json['granted'] as bool? ?? false,
        updatedAt: json['updatedAt'] as String?,
      );
}

class DonationRecord {
  const DonationRecord({
    required this.id,
    required this.donatedAt,
    required this.component,
    required this.status,
    required this.facilityName,
    required this.cityName,
  });

  final String id;
  final String donatedAt;
  final String component;
  final String status;
  final String facilityName;
  final String cityName;

  factory DonationRecord.fromJson(Map<String, dynamic> json) {
    final facility = (json['facility'] as Map?)?.cast<String, dynamic>();
    final city = (facility?['city'] as Map?)?.cast<String, dynamic>();
    return DonationRecord(
      id: json['id'] as String,
      donatedAt: json['donatedAt'] as String,
      component: json['component'] as String,
      status: json['status'] as String,
      facilityName: facility?['name'] as String? ?? '',
      cityName: city?['name'] as String? ?? '',
    );
  }
}

class DonorProfile {
  const DonorProfile({
    required this.id,
    required this.bloodGroup,
    required this.totalDonations,
    required this.emergencyContactable,
    this.dateOfBirth,
    this.gender,
    this.lastDonationAt,
    this.nextEligibleAt,
    this.consents = const [],
    this.donations = const [],
    this.cityId,
    this.pinCode,
    this.weightKg,
  });

  final String id;
  final String bloodGroup;
  final int totalDonations;
  final bool emergencyContactable;
  final String? dateOfBirth;
  final String? gender;
  final String? lastDonationAt;
  final String? nextEligibleAt;
  final List<DonorConsent> consents;
  final List<DonationRecord> donations;
  final String? cityId;
  final String? pinCode;
  final String? weightKg;

  factory DonorProfile.fromJson(Map<String, dynamic> json) => DonorProfile(
        id: json['id'] as String,
        bloodGroup: json['bloodGroup'] as String,
        totalDonations: json['totalDonations'] as int? ?? 0,
        emergencyContactable: json['emergencyContactable'] as bool? ?? false,
        dateOfBirth: json['dateOfBirth'] as String?,
        gender: json['gender'] as String?,
        lastDonationAt: json['lastDonationAt'] as String?,
        nextEligibleAt: json['nextEligibleAt'] as String?,
        consents: (json['consents'] as List? ?? const [])
            .map((entry) => DonorConsent.fromJson((entry as Map).cast<String, dynamic>()))
            .toList(),
        donations: (json['donations'] as List? ?? const [])
            .map((entry) => DonationRecord.fromJson((entry as Map).cast<String, dynamic>()))
            .toList(),
        cityId: json['cityId'] as String?,
        pinCode: json['pinCode'] as String?,
        weightKg: json['weightKg']?.toString(),
      );
}
