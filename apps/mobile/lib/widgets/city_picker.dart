import 'package:flutter/material.dart';

import '../models/city.dart';

class CityPicker extends StatelessWidget {
  const CityPicker({
    super.key,
    required this.cities,
    required this.value,
    required this.onChanged,
    this.label = 'City',
    this.includeAll = false,
  });

  final List<City> cities;
  final String? value;
  final ValueChanged<String?> onChanged;
  final String label;
  final bool includeAll;

  @override
  Widget build(BuildContext context) {
    final known = value != null && cities.any((city) => city.id == value);
    final current = known ? value! : '';
    return DropdownButtonFormField<String>(
      value: current,
      isExpanded: true,
      decoration: InputDecoration(labelText: label),
      items: [
        if (includeAll)
          const DropdownMenuItem(value: '', child: Text('All cities'))
        else if (current.isEmpty)
          const DropdownMenuItem(value: '', child: Text('Select city')),
        ...cities.map(
          (city) => DropdownMenuItem(value: city.id, child: Text(city.name, overflow: TextOverflow.ellipsis)),
        ),
      ],
      onChanged: (selected) => onChanged(selected == null || selected.isEmpty ? null : selected),
    );
  }
}
