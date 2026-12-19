class City {
  const City({
    required this.id,
    required this.name,
    required this.districtName,
    required this.stateName,
  });

  final String id;
  final String name;
  final String districtName;
  final String stateName;

  factory City.fromJson(Map<String, dynamic> json) {
    final district = (json['district'] as Map?)?.cast<String, dynamic>();
    final state = (district?['state'] as Map?)?.cast<String, dynamic>();
    return City(
      id: json['id'] as String,
      name: json['name'] as String,
      districtName: district?['name'] as String? ?? '',
      stateName: state?['name'] as String? ?? '',
    );
  }

  String get label => stateName.isEmpty ? name : '$name, $stateName';
}
