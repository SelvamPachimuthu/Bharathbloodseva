import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/api_client.dart';
import '../core/format.dart';
import '../core/session.dart';
import '../core/theme.dart';
import '../models/city.dart';
import '../widgets/city_picker.dart';
import 'request_detail_screen.dart';

class EmergencyScreen extends StatefulWidget {
  const EmergencyScreen({super.key});

  @override
  State<EmergencyScreen> createState() => _EmergencyScreenState();
}

class _EmergencyScreenState extends State<EmergencyScreen> {
  final _formKey = GlobalKey<FormState>();
  final _patientName = TextEditingController();
  final _age = TextEditingController();
  final _phone = TextEditingController();
  final _units = TextEditingController(text: '1');
  final _pin = TextEditingController();
  final _notes = TextEditingController();

  String _group = 'O_POSITIVE';
  String _component = 'PACKED_RED_CELLS';
  String _urgency = 'URGENT';
  String? _cityId;
  List<City> _cities = [];
  bool _submitting = false;

  ApiClient get _api => context.read<ApiClient>();

  @override
  void initState() {
    super.initState();
    _loadCities();
  }

  Future<void> _loadCities() async {
    try {
      final result = await _api.get('/regions/cities');
      if (!mounted) return;
      setState(() => _cities = (result as List).map((entry) => City.fromJson((entry as Map).cast<String, dynamic>())).toList());
    } catch (_) {
      // The form shows a validation error if no city can be selected.
    }
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    if (_cityId == null) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Select the city where blood is needed.')));
      return;
    }
    setState(() => _submitting = true);
    try {
      final hospitalId = context.read<Session>().facilityForRoles(['HOSPITAL_ADMIN', 'HOSPITAL_STAFF']);
      final result = await _api.post('/emergency-requests', body: {
        'patientName': _patientName.text.trim(),
        'patientAge': int.tryParse(_age.text),
        'contactPhone': _phone.text.trim(),
        'bloodGroup': _group,
        'component': _component,
        'unitsRequired': int.tryParse(_units.text) ?? 1,
        'urgency': _urgency,
        'cityId': _cityId,
        if (_pin.text.isNotEmpty) 'pinCode': _pin.text,
        if (_notes.text.isNotEmpty) 'clinicalNotes': _notes.text.trim(),
        if (hospitalId != null) 'hospitalId': hospitalId,
      }) as Map<String, dynamic>;

      if (!mounted) return;
      await showDialog<void>(
        context: context,
        builder: (dialogContext) => AlertDialog(
          title: const Text('Request submitted'),
          content: Text(
            'Request ${result['requestNumber']} is awaiting verification. Matching blood banks will be notified and you will receive updates.',
          ),
          actions: [
            TextButton(onPressed: () => Navigator.of(dialogContext).pop(), child: const Text('Close')),
            FilledButton(
              onPressed: () {
                Navigator.of(dialogContext).pop();
                Navigator.of(context).push(
                  MaterialPageRoute<void>(
                    builder: (_) => RequestDetailScreen(requestId: result['id'] as String),
                  ),
                );
              },
              child: const Text('Track request'),
            ),
          ],
        ),
      );
      _patientName.clear();
      _age.clear();
      _phone.clear();
      _units.text = '1';
      _pin.clear();
      _notes.clear();
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error.toString())));
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  void dispose() {
    for (final controller in [_patientName, _age, _phone, _units, _pin, _notes]) {
      controller.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Emergency request')),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(18, 6, 18, 28),
          children: [
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(color: AppColors.crimsonLight, borderRadius: BorderRadius.circular(12)),
              child: const Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(Icons.warning_amber_rounded, color: AppColors.crimson, size: 18),
                  SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Life-threatening emergency? Call 108 first. RaktaSetu coordinates blood supply; it does not provide medical care or decide compatibility.',
                      style: TextStyle(fontSize: 11, color: AppColors.crimsonDark, height: 1.4),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('Requirement', style: TextStyle(fontWeight: FontWeight.w700)),
                    const SizedBox(height: 10),
                    Row(
                      children: [
                        Expanded(
                          child: DropdownButtonFormField<String>(
                            value: _group,
                            decoration: const InputDecoration(labelText: 'Blood group'),
                            items: bloodGroups
                                .map((group) => DropdownMenuItem(value: group, child: Text(bloodGroupLabel(group))))
                                .toList(),
                            onChanged: (value) => setState(() => _group = value ?? _group),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: TextFormField(
                            controller: _units,
                            keyboardType: TextInputType.number,
                            decoration: const InputDecoration(labelText: 'Units'),
                            validator: (value) {
                              final units = int.tryParse(value ?? '');
                              if (units == null || units < 1 || units > 20) return '1–20';
                              return null;
                            },
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    DropdownButtonFormField<String>(
                      value: _component,
                      decoration: const InputDecoration(labelText: 'Component'),
                      items: bloodComponents
                          .map((component) => DropdownMenuItem(value: component, child: Text(titleCase(component))))
                          .toList(),
                      onChanged: (value) => setState(() => _component = value ?? _component),
                    ),
                    const SizedBox(height: 10),
                    SegmentedButton<String>(
                      segments: const [
                        ButtonSegment(value: 'CRITICAL', label: Text('Critical')),
                        ButtonSegment(value: 'URGENT', label: Text('Urgent')),
                        ButtonSegment(value: 'ROUTINE', label: Text('Routine')),
                      ],
                      selected: {_urgency},
                      onSelectionChanged: (selection) => setState(() => _urgency = selection.first),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 12),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  children: [
                    TextFormField(
                      controller: _patientName,
                      textCapitalization: TextCapitalization.words,
                      decoration: const InputDecoration(labelText: 'Patient name *'),
                      validator: (value) => (value ?? '').trim().length < 2 ? 'Enter the patient name' : null,
                    ),
                    const SizedBox(height: 10),
                    Row(
                      children: [
                        Expanded(
                          child: TextFormField(
                            controller: _age,
                            keyboardType: TextInputType.number,
                            decoration: const InputDecoration(labelText: 'Age'),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: TextFormField(
                            controller: _phone,
                            keyboardType: TextInputType.phone,
                            decoration: const InputDecoration(labelText: 'Contact phone *'),
                            validator: (value) {
                              final phone = (value ?? '').replaceAll(RegExp(r'[^0-9]'), '');
                              return phone.length < 8 ? 'Enter a valid phone' : null;
                            },
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    CityPicker(
                      cities: _cities,
                      value: _cityId,
                      label: 'City where blood is needed *',
                      onChanged: (value) => setState(() => _cityId = value),
                    ),
                    const SizedBox(height: 10),
                    TextFormField(
                      controller: _pin,
                      keyboardType: TextInputType.number,
                      maxLength: 6,
                      decoration: const InputDecoration(labelText: 'PIN code (optional)', counterText: ''),
                    ),
                    const SizedBox(height: 10),
                    TextFormField(
                      controller: _notes,
                      maxLines: 3,
                      decoration: const InputDecoration(labelText: 'Clinical notes (optional)'),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 14),
            FilledButton.icon(
              onPressed: _submitting ? null : _submit,
              icon: _submitting
                  ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                  : const Icon(Icons.sos),
              label: const Text('Submit emergency request'),
            ),
            const SizedBox(height: 8),
            const Text(
              'Patient details are encrypted at rest and shared only with authorized responders. Submitting a request does not guarantee availability.',
              style: TextStyle(fontSize: 10, color: AppColors.inkMuted, height: 1.4),
            ),
          ],
        ),
      ),
    );
  }
}
