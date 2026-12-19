import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/api_client.dart';
import '../core/format.dart';
import '../core/theme.dart';
import '../models/availability.dart';
import '../models/city.dart';
import '../widgets/availability_card.dart';
import '../widgets/blood_group_chip.dart';
import '../widgets/city_picker.dart';
import '../widgets/empty_state.dart';
import '../widgets/status_chip.dart';

class SearchScreen extends StatefulWidget {
  const SearchScreen({super.key, this.initialGroup});

  final String? initialGroup;

  @override
  State<SearchScreen> createState() => _SearchScreenState();
}

class _SearchScreenState extends State<SearchScreen> {
  late String? _group = widget.initialGroup;
  String? _component;
  String? _cityId;
  bool _facilityView = false;
  List<City> _cities = [];
  Future<List<AvailabilityBucket>>? _availability;
  Future<List<FacilityAvailability>>? _facilities;

  ApiClient get _api => context.read<ApiClient>();

  @override
  void initState() {
    super.initState();
    _loadCities();
    _availability = _fetchAvailability();
  }

  Map<String, String> get _query => {
        if (_group != null) 'bloodGroup': _group!,
        if (_component != null) 'component': _component!,
        if (_cityId != null) 'cityId': _cityId!,
      };

  Future<List<AvailabilityBucket>> _fetchAvailability() async {
    final result = await _api.get('/availability', query: _query);
    return (result as List).map((entry) => AvailabilityBucket.fromJson((entry as Map).cast<String, dynamic>())).toList();
  }

  Future<List<FacilityAvailability>> _fetchFacilities() async {
    final result = await _api.get('/availability/facilities', query: _query);
    return (result as List).map((entry) => FacilityAvailability.fromJson((entry as Map).cast<String, dynamic>())).toList();
  }

  Future<void> _loadCities() async {
    try {
      final result = await _api.get('/regions/cities');
      if (!mounted) return;
      setState(() => _cities = (result as List).map((entry) => City.fromJson((entry as Map).cast<String, dynamic>())).toList());
    } catch (_) {
      // City filter is optional; the search still works without it.
    }
  }

  void _search() {
    setState(() {
      if (_facilityView) {
        _facilities = _fetchFacilities();
      } else {
        _availability = _fetchAvailability();
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Find blood')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(18, 6, 18, 28),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  CityPicker(
                    cities: _cities,
                    value: _cityId,
                    includeAll: true,
                    onChanged: (value) {
                      _cityId = value;
                      _search();
                    },
                  ),
                  const SizedBox(height: 12),
                  const Text('Blood group', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: AppColors.inkMuted)),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: [
                      ChoiceChip(
                        label: const Text('All'),
                        selected: _group == null,
                        onSelected: (_) {
                          _group = null;
                          _search();
                        },
                      ),
                      ...bloodGroups.map(
                        (group) => BloodGroupChip(
                          group: group,
                          selected: _group == group,
                          onTap: () {
                            _group = _group == group ? null : group;
                            _search();
                          },
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  DropdownButtonFormField<String>(
                    value: _component ?? '',
                    decoration: const InputDecoration(labelText: 'Component'),
                    items: [
                      const DropdownMenuItem(value: '', child: Text('All components')),
                      ...bloodComponents.map(
                        (component) => DropdownMenuItem(value: component, child: Text(titleCase(component))),
                      ),
                    ],
                    onChanged: (value) {
                      _component = (value == null || value.isEmpty) ? null : value;
                      _search();
                    },
                  ),
                  const SizedBox(height: 12),
                  SizedBox(
                    width: double.infinity,
                    child: SegmentedButton<bool>(
                      segments: const [
                        ButtonSegment(value: false, label: Text('By city'), icon: Icon(Icons.location_city, size: 16)),
                        ButtonSegment(value: true, label: Text('By facility'), icon: Icon(Icons.local_hospital_outlined, size: 16)),
                      ],
                      selected: {_facilityView},
                      onSelectionChanged: (selection) {
                        _facilityView = selection.first;
                        _search();
                      },
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 14),
          if (_facilityView)
            AsyncView<List<FacilityAvailability>>(
              future: _facilities,
              onRetry: _search,
              builder: (context, rows) {
                if (rows.isEmpty) {
                  return const EmptyState(
                    icon: Icons.water_drop_outlined,
                    title: 'No verified availability matches',
                    message: 'Try another blood group or city. Only eligible units at verified facilities are counted.',
                  );
                }
                return Column(
                  children: rows
                      .map(
                        (row) => Padding(
                          padding: const EdgeInsets.only(bottom: 8),
                          child: Card(
                            child: Padding(
                              padding: const EdgeInsets.all(12),
                              child: Row(
                                children: [
                                  BloodGroupChip(group: row.bloodGroup),
                                  const SizedBox(width: 10),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(row.facilityName, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
                                        Text(
                                          '${row.cityName} · ${titleCase(row.component)} · ${row.pinCode}',
                                          style: const TextStyle(fontSize: 10, color: AppColors.inkMuted),
                                        ),
                                        const SizedBox(height: 2),
                                        FreshnessChip(status: row.freshnessStatus, updatedAt: row.dataFreshnessAt),
                                      ],
                                    ),
                                  ),
                                  Column(
                                    crossAxisAlignment: CrossAxisAlignment.end,
                                    children: [
                                      Text('${row.availableUnits}', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: AppColors.teal)),
                                      Text(row.emergencyPhone ?? row.phone, style: const TextStyle(fontSize: 9, color: AppColors.inkMuted)),
                                    ],
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      )
                      .toList(),
                );
              },
            )
          else
            AsyncView<List<AvailabilityBucket>>(
              future: _availability,
              onRetry: _search,
              builder: (context, buckets) {
                if (buckets.isEmpty) {
                  return const EmptyState(
                    icon: Icons.water_drop_outlined,
                    title: 'No verified availability matches',
                    message: 'Try another blood group or city. Only released, tested, unexpired and unreserved units at verified blood banks are counted.',
                  );
                }
                return Column(
                  children: buckets
                      .map((bucket) => Padding(
                            padding: const EdgeInsets.only(bottom: 8),
                            child: AvailabilityCard(bucket: bucket),
                          ))
                      .toList(),
                );
              },
            ),
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(color: AppColors.sandDark, borderRadius: BorderRadius.circular(12)),
            child: const Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(Icons.verified_user_outlined, size: 14, color: AppColors.teal),
                SizedBox(width: 6),
                Expanded(
                  child: Text(
                    'Counts come from verified blood bank inventory. Confirm with the facility; the hospital blood bank performs final grouping and cross-matching.',
                    style: TextStyle(fontSize: 10, color: AppColors.inkMuted, height: 1.4),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
