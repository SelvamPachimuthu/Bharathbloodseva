import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/api_client.dart';
import '../core/session.dart';
import '../core/theme.dart';
import '../widgets/blood_group_chip.dart';
import '../widgets/empty_state.dart';
import 'directory_screen.dart';
import 'donor_screen.dart';
import 'notifications_screen.dart';
import 'search_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  Future<Map<String, dynamic>>? _summary;

  ApiClient get _api => context.read<ApiClient>();

  @override
  void initState() {
    super.initState();
    _summary = _loadSummary();
  }

  Future<Map<String, dynamic>> _loadSummary() async {
    final result = await _api.get('/availability/summary');
    return (result as Map).cast<String, dynamic>();
  }

  void _reload() => setState(() => _summary = _loadSummary());

  void _openSearch([String? group]) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(builder: (_) => SearchScreen(initialGroup: group)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final session = context.watch<Session>();
    final firstName = (session.user?['fullName'] as String? ?? 'there').split(' ').first;

    return Scaffold(
      appBar: AppBar(
        title: Row(
          children: [
            Container(
              width: 30,
              height: 30,
              decoration: BoxDecoration(color: AppColors.crimson, borderRadius: BorderRadius.circular(9)),
              child: const Icon(Icons.bloodtype, size: 18, color: Colors.white),
            ),
            const SizedBox(width: 8),
            const Text('RaktaSetu', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
          ],
        ),
        actions: [
          IconButton(
            onPressed: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const NotificationsScreen())),
            icon: const Icon(Icons.notifications_none),
            tooltip: 'Notifications',
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () async => _reload(),
        child: ListView(
          padding: const EdgeInsets.fromLTRB(18, 6, 18, 28),
          children: [
            Text('Hello, $firstName', style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800, letterSpacing: -0.4)),
            const SizedBox(height: 2),
            const Text('Find verified blood or raise an emergency request.', style: TextStyle(color: AppColors.inkMuted, fontSize: 12)),
            const SizedBox(height: 16),
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                gradient: const LinearGradient(colors: [AppColors.crimsonDark, AppColors.crimson]),
                borderRadius: BorderRadius.circular(18),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('Need blood now?', style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w700)),
                  const SizedBox(height: 4),
                  const Text(
                    'Raise a request and matching verified blood banks are notified.',
                    style: TextStyle(color: Colors.white70, fontSize: 12, height: 1.4),
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      FilledButton.icon(
                        style: FilledButton.styleFrom(backgroundColor: Colors.white, foregroundColor: AppColors.crimsonDark),
                        onPressed: () => Navigator.of(context).push(
                          MaterialPageRoute<void>(builder: (_) => const EmergencyScreen()),
                        ),
                        icon: const Icon(Icons.sos, size: 16),
                        label: const Text('Emergency request'),
                      ),
                      const SizedBox(width: 8),
                      OutlinedButton(
                        style: OutlinedButton.styleFrom(
                          foregroundColor: Colors.white,
                          side: const BorderSide(color: Colors.white38),
                        ),
                        onPressed: _openSearch,
                        child: const Text('Search blood'),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 20),
            const Text('Browse by blood group', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: ['A_POSITIVE', 'A_NEGATIVE', 'B_POSITIVE', 'B_NEGATIVE', 'AB_POSITIVE', 'AB_NEGATIVE', 'O_POSITIVE', 'O_NEGATIVE']
                  .map((group) => BloodGroupChip(group: group, onTap: () => _openSearch(group)))
                  .toList(),
            ),
            const SizedBox(height: 20),
            Row(
              children: [
                const Expanded(child: Text('Verified availability', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 14))),
                TextButton(onPressed: _reload, child: const Text('Refresh', style: TextStyle(fontSize: 11))),
              ],
            ),
            AsyncView<Map<String, dynamic>>(
              future: _summary,
              onRetry: _reload,
              builder: (context, data) {
                final total = data['totalUnits'] as int? ?? 0;
                final byGroup = (data['byGroup'] as List? ?? const [])
                    .map((entry) => (entry as Map).cast<String, dynamic>())
                    .toList();
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Row(
                          children: [
                            const Icon(Icons.water_drop, color: AppColors.teal),
                            const SizedBox(width: 10),
                            const Expanded(child: Text('Eligible units across verified banks', style: TextStyle(fontSize: 12))),
                            Text('$total', style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800, color: AppColors.teal)),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 8),
                    if (byGroup.isNotEmpty)
                      Wrap(
                        spacing: 6,
                        runSpacing: 6,
                        children: byGroup
                            .map(
                              (entry) => Container(
                                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                decoration: BoxDecoration(
                                  color: Colors.white,
                                  borderRadius: BorderRadius.circular(8),
                                  border: Border.all(color: AppColors.border),
                                ),
                                child: Text(
                                  '${(entry['bloodGroup'] as String).replaceAll('_', ' ')} · ${entry['units']}',
                                  style: const TextStyle(fontSize: 10, color: AppColors.inkMuted),
                                ),
                              ),
                            )
                            .toList(),
                      ),
                  ],
                );
              },
            ),
            const SizedBox(height: 20),
            const Text('Explore', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
            const SizedBox(height: 8),
            GridView.count(
              crossAxisCount: 2,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              mainAxisSpacing: 8,
              crossAxisSpacing: 8,
              childAspectRatio: 2.4,
              children: [
                _ActionTile(icon: Icons.bloodtype_outlined, label: 'Blood banks', onTap: () => _openDirectory(context, 'blood-bank')),
                _ActionTile(icon: Icons.local_hospital_outlined, label: 'Hospitals', onTap: () => _openDirectory(context, 'hospital')),
                _ActionTile(
                  icon: Icons.volunteer_activism_outlined,
                  label: 'Donor profile',
                  onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const DonorScreen())),
                ),
                _ActionTile(icon: Icons.search, label: 'Search blood', onTap: _openSearch),
              ],
            ),
            const SizedBox(height: 20),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: AppColors.sandDark,
                borderRadius: BorderRadius.circular(12),
              ),
              child: const Text(
                'RaktaSetu coordinates availability. It does not make transfusion or compatibility decisions. In an emergency call 108.',
                style: TextStyle(fontSize: 10, color: AppColors.inkMuted, height: 1.4),
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _openDirectory(BuildContext context, String kind) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(builder: (_) => DirectoryScreen(initialKind: kind)),
    );
  }
}

class _ActionTile extends StatelessWidget {
  const _ActionTile({required this.icon, required this.label, required this.onTap});

  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: Container(
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: AppColors.border),
        ),
        padding: const EdgeInsets.symmetric(horizontal: 12),
        child: Row(
          children: [
            Icon(icon, size: 18, color: AppColors.crimson),
            const SizedBox(width: 8),
            Expanded(child: Text(label, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600))),
          ],
        ),
      ),
    );
  }
}
