import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/api_client.dart';
import '../core/session.dart';
import '../core/theme.dart';
import '../models/donor_profile.dart';
import 'directory_screen.dart';
import 'donor_screen.dart';
import 'notifications_screen.dart';

class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  Future<DonorProfile?>? _donor;

  ApiClient get _api => context.read<ApiClient>();

  @override
  void initState() {
    super.initState();
    _donor = _loadDonor();
  }

  Future<DonorProfile?> _loadDonor() async {
    try {
      final result = await _api.get('/donors/me');
      return DonorProfile.fromJson((result as Map).cast<String, dynamic>());
    } catch (_) {
      return null;
    }
  }

  void _reloadDonor() => setState(() => _donor = _loadDonor());

  @override
  Widget build(BuildContext context) {
    final session = context.watch<Session>();
    final user = session.user;
    final roles = session.roles;
    final memberships = session.memberships;

    return Scaffold(
      appBar: AppBar(title: const Text('Profile')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(18, 6, 18, 28),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Row(
                children: [
                  CircleAvatar(
                    radius: 26,
                    backgroundColor: AppColors.crimsonLight,
                    child: Text(
                      (user?['fullName'] as String? ?? 'U').substring(0, 1).toUpperCase(),
                      style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.crimson, fontSize: 20),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(user?['fullName'] as String? ?? '—', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
                        Text(user?['email'] as String? ?? '', style: const TextStyle(fontSize: 11, color: AppColors.inkMuted)),
                        Text(user?['phone'] as String? ?? '', style: const TextStyle(fontSize: 11, color: AppColors.inkMuted)),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: roles
                .map(
                  (role) => Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                    decoration: BoxDecoration(color: AppColors.sandDark, borderRadius: BorderRadius.circular(999)),
                    child: Text(role.replaceAll('_', ' ').toLowerCase(), style: const TextStyle(fontSize: 9, color: AppColors.inkMuted)),
                  ),
                )
                .toList(),
          ),
          const SizedBox(height: 16),
          const Text('Donor', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
          const SizedBox(height: 6),
          FutureBuilder<DonorProfile?>(
            future: _donor,
            builder: (context, snapshot) {
              if (snapshot.connectionState == ConnectionState.waiting) {
                return const Card(child: Padding(padding: EdgeInsets.all(16), child: LinearProgressIndicator()));
              }
              final donor = snapshot.data;
              if (donor == null) {
                return Card(
                  child: ListTile(
                    leading: const Icon(Icons.volunteer_activism_outlined, color: AppColors.crimson),
                    title: const Text('Become a blood donor', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                    subtitle: const Text('Register, choose consent, see your history', style: TextStyle(fontSize: 10)),
                    trailing: const Icon(Icons.chevron_right, size: 18),
                    onTap: () async {
                      await Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const DonorScreen()));
                      if (mounted) _reloadDonor();
                    },
                  ),
                );
              }
              return Card(
                child: InkWell(
                  onTap: () async {
                    await Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const DonorScreen()));
                    if (mounted) _reloadDonor();
                  },
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Text(donor.bloodGroup.replaceAll('_', ' '), style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16, color: AppColors.crimson)),
                            const Spacer(),
                            const Icon(Icons.chevron_right, size: 18),
                          ],
                        ),
                        const SizedBox(height: 4),
                        Text('${donor.totalDonations} donation(s) · ${donor.emergencyContactable ? 'emergency-contactable' : 'contact not shared'}', style: const TextStyle(fontSize: 11, color: AppColors.inkMuted)),
                      ],
                    ),
                  ),
                ),
              );
            },
          ),
          const SizedBox(height: 16),
          const Text('More', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
          const SizedBox(height: 6),
          Card(
            child: Column(
              children: [
                ListTile(
                  dense: true,
                  leading: const Icon(Icons.notifications_none, color: AppColors.crimson),
                  title: const Text('Notifications', style: TextStyle(fontSize: 13)),
                  trailing: const Icon(Icons.chevron_right, size: 18),
                  onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const NotificationsScreen())),
                ),
                const Divider(),
                ListTile(
                  dense: true,
                  leading: const Icon(Icons.bloodtype_outlined, color: AppColors.crimson),
                  title: const Text('Blood bank directory', style: TextStyle(fontSize: 13)),
                  trailing: const Icon(Icons.chevron_right, size: 18),
                  onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const DirectoryScreen(initialKind: 'blood-bank'))),
                ),
                const Divider(),
                ListTile(
                  dense: true,
                  leading: const Icon(Icons.local_hospital_outlined, color: AppColors.crimson),
                  title: const Text('Hospital directory', style: TextStyle(fontSize: 13)),
                  trailing: const Icon(Icons.chevron_right, size: 18),
                  onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const DirectoryScreen(initialKind: 'hospital'))),
                ),
              ],
            ),
          ),
          if (memberships.isNotEmpty) ...[
            const SizedBox(height: 16),
            const Text('Memberships', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
            const SizedBox(height: 6),
            Card(
              child: Column(
                children: memberships
                    .map(
                      (membership) => ListTile(
                        dense: true,
                        leading: const Icon(Icons.badge_outlined, size: 18, color: AppColors.inkMuted),
                        title: Text((membership['role'] as String).replaceAll('_', ' ').toLowerCase(), style: const TextStyle(fontSize: 12)),
                        subtitle: Text('Scope: ${membership['scope']}', style: const TextStyle(fontSize: 10)),
                      ),
                    )
                    .toList(),
              ),
            ),
          ],
          const SizedBox(height: 16),
          OutlinedButton.icon(
            onPressed: () => context.read<Session>().signOut(),
            style: OutlinedButton.styleFrom(foregroundColor: AppColors.crimson),
            icon: const Icon(Icons.logout, size: 16),
            label: const Text('Sign out'),
          ),
          const SizedBox(height: 12),
          const Text(
            'RaktaSetu 1.0.0 · Emergency blood availability, connected.',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 10, color: AppColors.inkMuted),
          ),
        ],
      ),
    );
  }
}
