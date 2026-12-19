class EmergencyRequestSummary {
  const EmergencyRequestSummary({
    required this.id,
    required this.requestNumber,
    required this.bloodGroup,
    required this.component,
    required this.unitsRequired,
    required this.fulfilledUnits,
    required this.urgency,
    required this.status,
    required this.createdAt,
    this.cityName,
    this.hospitalName,
  });

  final String id;
  final String requestNumber;
  final String bloodGroup;
  final String component;
  final int unitsRequired;
  final int fulfilledUnits;
  final String urgency;
  final String status;
  final String createdAt;
  final String? cityName;
  final String? hospitalName;

  factory EmergencyRequestSummary.fromJson(Map<String, dynamic> json) {
    final hospital = (json['hospital'] as Map?)?.cast<String, dynamic>();
    return EmergencyRequestSummary(
      id: json['id'] as String,
      requestNumber: json['requestNumber'] as String,
      bloodGroup: json['bloodGroup'] as String,
      component: json['component'] as String,
      unitsRequired: json['unitsRequired'] as int? ?? 1,
      fulfilledUnits: json['fulfilledUnits'] as int? ?? 0,
      urgency: json['urgency'] as String,
      status: json['status'] as String,
      createdAt: json['createdAt'] as String,
      cityName: json['cityName'] as String?,
      hospitalName: hospital?['name'] as String?,
    );
  }
}
