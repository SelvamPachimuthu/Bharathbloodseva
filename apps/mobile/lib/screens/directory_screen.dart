import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/api_client.dart';
import '../models/city.dart';
import '../models/facility.dart';
import '../widgets/city_picker.dart';
import '../widgets/empty_state.dart';
import '../widgets/facility_card.dart';

class DirectoryScreen extends StatefulWidget {
  const DirectoryScreen({super.key, this.initialKind = 'blood-bank'});

  final String initialKind;

  @override
  State<DirectoryScreen> createState() => _DirectoryScreenState();
}

class _DirectoryScreenState extends State<DirectoryScreen> {
  late String _kind = widget.initialKind;
  String? _cityId;
  List<City> _cities = [];
  Future<List<Facility>>? _future;

  ApiClient get _api => context.read<ApiClient>();

  @override
  void initState() {
    super.initState();
    _loadCities();
    _future = _loadFacilities();
  }

  Future<void> _loadCities() async {
    try {
      final result = await _api.get('/regions/cities');
      if (!mounted) return;
      setState(() => _cities = (result as List).map((entry) => City.fromJson((entry as Map).cast<String, dynamic>())).toList());
    } catch (_) {
      // Optional filter.
    }
  }

  Future<List<Facility>> _loadFacilities() async {
    final path = _kind == 'blood-bank' ? '/blood-banks' : '/hospitals';
    final result = await _api.get(
      path,
      query: {'pageSize': '50', if (_cityId != null) 'cityId': _cityId!},
    );
    final items = ((result as Map)['items'] as List? ?? const []);
    return items.map((entry) => Facility.fromJson((entry as Map).cast<String, dynamic>(), kind: _kind)).toList();
  }

  void _reload() => setState(() => _future = _loadFacilities());

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Directory')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(18, 6, 18, 28),
        children: [
          CityPicker(
            cities: _cities,
            value: _cityId,
            includeAll: true,
            onChanged: (value) {
              _cityId = value;
              _reload();
            },
          ),
          const SizedBox(height: 10),
          SegmentedButton<String>(
            segments: const [
              ButtonSegment(value: 'blood-bank', label: Text('Blood banks'), icon: Icon(Icons.bloodtype_outlined, size: 16)),
              ButtonSegment(value: 'hospital', label: Text('Hospitals'), icon: Icon(Icons.local_hospital_outlined, size: 16)),
            ],
            selected: {_kind},
            onSelectionChanged: (selection) {
              _kind = selection.first;
              _reload();
            },
          ),
          const SizedBox(height: 12),
          AsyncView<List<Facility>>(
            future: _future,
            onRetry: _reload,
            builder: (context, facilities) {
              if (facilities.isEmpty) {
                return const EmptyState(
                  icon: Icons.domain_disabled_outlined,
                  title: 'No verified facilities found',
                  message: 'Try another city. Facilities appear after official verification.',
                );
              }
              return Column(
                children: facilities
                    .map((facility) => Padding(
                          padding: const EdgeInsets.only(bottom: 8),
                          child: FacilityCard(facility: facility),
                        ))
                    .toList(),
              );
            },
          ),
        ],
      ),
    );
  }
}
