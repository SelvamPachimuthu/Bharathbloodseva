import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/api_client.dart';
import '../core/format.dart';
import '../core/theme.dart';
import '../models/city.dart';
import '../models/donor_profile.dart';
import '../widgets/city_picker.dart';

const _consentMeta = {
  'EMERGENCY_CONTACT': (
    title: 'Emergency contact sharing',
    description: 'Verified blood banks may contact you for a matching emergency request.',
  ),
  'DONATION_HISTORY': (
    title: 'Donation history',
    description: 'Keep your donation history in your account.',
  ),
  'RESEARCH': (
    title: 'Research (de-identified)',
    description: 'Use aggregated, de-identified data for planning.',
  ),
  'MARKETING': (
    title: 'Campaigns and updates',
    description: 'Donation drive announcements. Off by default.',
  ),
};

class DonorScreen extends StatefulWidget {
  const DonorScreen({super.key});

  @override
  State<DonorScreen> createState() => _DonorScreenState();
}

class _DonorScreenState extends State<DonorScreen> {
  final _formKey = GlobalKey<FormState>();
  final _dob = TextEditingController();
  final _weight = TextEditingController();
  final _pin = TextEditingController();

  String _group = 'O_POSITIVE';
  String _gender = 'FEMALE';
  String? _cityId;
  List<City> _cities = [];
  DonorProfile? _profile;
  bool _loading = true;
  bool _saving = false;
  String? _busyScope;
  String? _error;

  ApiClient get _api => context.read<ApiClient>();

  @override
  void initState() {
    super.initState();
    _bootstrap();
  }

  Future<void> _bootstrap() async {
    try {
      final result = await _api.get('/regions/cities');
      _cities = (result as List).map((entry) => City.fromJson((entry as Map).cast<String, dynamic>())).toList();
    } catch (_) {
      // City is optional.
    }
    await _refreshProfile();
    if (mounted) setState(() => _loading = false);
  }

  Future<void> _refreshProfile() async {
    try {
      final result = await _api.get('/donors/me');
      final profile = DonorProfile.fromJson((result as Map).cast<String, dynamic>());
      if (!mounted) return;
      setState(() {
        _profile = profile;
        _group = profile.bloodGroup;
        _cityId = profile.cityId;
        _pin.text = profile.pinCode ?? '';
        _weight.text = profile.weightKg ?? '';
        if (profile.dateOfBirth != null) {
          _dob.text = profile.dateOfBirth!.length >= 10
              ? profile.dateOfBirth!.substring(0, 10)
              : profile.dateOfBirth!;
        }
        if (profile.gender != null) _gender = profile.gender!;
        _error = null;
      });
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() {
        _profile = null;
        if (error.statusCode != 404) _error = error.message;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() => _error = error.toString());
    }
  }

  Future<void> _toggleConsent(DonorConsent consent) async {
    setState(() => _busyScope = consent.scope);
    try {
      await _api.post('/donors/me/consents', body: {
        'scope': consent.scope,
        'action': consent.granted ? 'REVOKED' : 'GRANTED',
      });
      await _refreshProfile();
    } catch (error) {
      if (mounted) setState(() => _error = error.toString());
    } finally {
      if (mounted) setState(() => _busyScope = null);
    }
  }

  Future<void> _pickDob() async {
    final picked = await showDatePicker(
      context: context,
      firstDate: DateTime(1940),
      lastDate: DateTime.now(),
      initialDate: DateTime.tryParse(_dob.text) ?? DateTime(1995),
    );
    if (picked != null) {
      _dob.text = picked.toIso8601String().substring(0, 10);
    }
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    if (_dob.text.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Select your date of birth.')));
      return;
    }
    setState(() => _saving = true);
    final body = <String, dynamic>{
      'bloodGroup': _group,
      'dateOfBirth': _dob.text,
      'gender': _gender,
      if (_weight.text.isNotEmpty) 'weightKg': int.tryParse(_weight.text),
      if (_cityId != null) 'cityId': _cityId,
      if (_pin.text.isNotEmpty) 'pinCode': _pin.text,
    };
    try {
      if (_profile == null) {
        await _api.post('/donors/register', body: body);
      } else {
        await _api.patch('/donors/me', body: body);
      }
      await _refreshProfile();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Donor profile saved.')));
      }
    } catch (error) {
      if (mounted) setState(() => _error = error.toString());
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  void dispose() {
    for (final controller in [_dob, _weight, _pin]) {
      controller.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Donor profile')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.fromLTRB(18, 6, 18, 28),
              children: [
                if (_error != null)
                  Container(
                    margin: const EdgeInsets.only(bottom: 10),
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(color: AppColors.crimsonLight, borderRadius: BorderRadius.circular(10)),
                    child: Text(_error!, style: const TextStyle(fontSize: 11, color: AppColors.crimsonDark)),
                  ),
                if (_profile != null) ...[
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Text(_profile!.bloodGroup.replaceAll('_', ' '), style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800, color: AppColors.crimson)),
                              const Spacer(),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                decoration: BoxDecoration(color: AppColors.tealLight, borderRadius: BorderRadius.circular(999)),
                                child: Text(
                                  _profile!.emergencyContactable ? 'Emergency-contactable' : 'Contact not shared',
                                  style: const TextStyle(fontSize: 9, color: AppColors.teal, fontWeight: FontWeight.w600),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 6),
                          Text('${_profile!.totalDonations} donation(s) · last donated ${formatDate(_profile!.lastDonationAt)}', style: const TextStyle(fontSize: 11, color: AppColors.inkMuted)),
                          Text('Earliest next window ${formatDate(_profile!.nextEligibleAt)}', style: const TextStyle(fontSize: 11, color: AppColors.inkMuted)),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  const Text('Consent settings', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                  const SizedBox(height: 4),
                  Card(
                    child: Column(
                      children: _profile!.consents
                          .map(
                            (consent) => SwitchListTile(
                              dense: true,
                              value: consent.granted,
                              onChanged: _busyScope != null ? null : (_) => _toggleConsent(consent),
                              title: Text(
                                _consentMeta[consent.scope]?.title ?? consent.scope,
                                style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
                              ),
                              subtitle: Text(
                                _consentMeta[consent.scope]?.description ?? '',
                                style: const TextStyle(fontSize: 10, color: AppColors.inkMuted),
                              ),
                            ),
                          )
                          .toList(),
                    ),
                  ),
                  const SizedBox(height: 12),
                  const Text('Donation history', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                  const SizedBox(height: 4),
                  Card(
                    child: Column(
                      children: _profile!.donations.isEmpty
                          ? const [ListTile(dense: true, title: Text('No donations recorded yet.', style: TextStyle(fontSize: 11)))]
                          : _profile!.donations
                              .map(
                                (donation) => ListTile(
                                  dense: true,
                                  leading: const Icon(Icons.water_drop_outlined, size: 18, color: AppColors.crimson),
                                  title: Text(donation.facilityName, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
                                  subtitle: Text('${donation.cityName} · ${titleCase(donation.component)}', style: const TextStyle(fontSize: 10)),
                                  trailing: Text(formatDate(donation.donatedAt), style: const TextStyle(fontSize: 10, color: AppColors.inkMuted)),
                                ),
                              )
                              .toList(),
                    ),
                  ),
                  const SizedBox(height: 16),
                ],
                const Text('Your details', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                const SizedBox(height: 6),
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Form(
                      key: _formKey,
                      child: Column(
                        children: [
                          DropdownButtonFormField<String>(
                            value: _group,
                            decoration: const InputDecoration(labelText: 'Blood group'),
                            items: bloodGroups
                                .map((group) => DropdownMenuItem(value: group, child: Text(bloodGroupLabel(group))))
                                .toList(),
                            onChanged: (value) => setState(() => _group = value ?? _group),
                          ),
                          const SizedBox(height: 10),
                          TextFormField(
                            controller: _dob,
                            readOnly: true,
                            onTap: _pickDob,
                            decoration: const InputDecoration(labelText: 'Date of birth *', suffixIcon: Icon(Icons.calendar_today, size: 16)),
                            validator: (value) => (value == null || value.isEmpty) ? 'Select date of birth' : null,
                          ),
                          const SizedBox(height: 10),
                          Row(
                            children: [
                              Expanded(
                                child: DropdownButtonFormField<String>(
                                  value: _gender,
                                  decoration: const InputDecoration(labelText: 'Gender'),
                                  items: const [
                                    DropdownMenuItem(value: 'FEMALE', child: Text('Female')),
                                    DropdownMenuItem(value: 'MALE', child: Text('Male')),
                                    DropdownMenuItem(value: 'OTHER', child: Text('Other')),
                                  ],
                                  onChanged: (value) => setState(() => _gender = value ?? _gender),
                                ),
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: TextFormField(
                                  controller: _weight,
                                  keyboardType: TextInputType.number,
                                  decoration: const InputDecoration(labelText: 'Weight (kg)'),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 10),
                          CityPicker(
                            cities: _cities,
                            value: _cityId,
                            onChanged: (value) => setState(() => _cityId = value),
                          ),
                          const SizedBox(height: 10),
                          TextFormField(
                            controller: _pin,
                            keyboardType: TextInputType.number,
                            maxLength: 6,
                            decoration: const InputDecoration(labelText: 'PIN code', counterText: ''),
                          ),
                          const SizedBox(height: 12),
                          SizedBox(
                            width: double.infinity,
                            child: FilledButton(
                              onPressed: _saving ? null : _save,
                              child: _saving
                                  ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                                  : Text(_profile == null ? 'Register as donor' : 'Save details'),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 10),
                const Text(
                  'Final donor eligibility is determined by the blood bank medical team. RaktaSetu records your details and consent only.',
                  style: TextStyle(fontSize: 10, color: AppColors.inkMuted, height: 1.4),
                ),
              ],
            ),
    );
  }
}
