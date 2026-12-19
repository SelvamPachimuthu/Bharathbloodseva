import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/session.dart';
import '../core/theme.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _DemoIdentity {
  const _DemoIdentity(this.label, this.id, this.hint, this.email);
  final String label;
  final String id;
  final String hint;
  final String email;
}

const _identities = [
  _DemoIdentity('Central Super Admin', 'central-super-admin', 'Everything, all tenants', 'superadmin@raktasetu.example'),
  _DemoIdentity('Blood Bank Owner', 'central-bank-owner', 'Chennai Central Blood Bank', 'owner@chennaiblood.example'),
  _DemoIdentity('Inventory Staff', 'central-inventory-staff', 'Units, reservations, issuance', 'inventory@chennaiblood.example'),
  _DemoIdentity('Hospital Admin', 'central-hospital-admin', 'Government General Hospital', 'admin@ggh.example'),
  _DemoIdentity('City Administrator', 'central-city-admin', 'Chennai region', 'cityadmin@chennai.example'),
  _DemoIdentity('Blood Donor', 'central-donor-1', 'Consent, history, requests', 'donor1@example.com'),
  _DemoIdentity('Patient / Public', 'central-patient-1', 'Emergency requests', 'patient1@example.com'),
];

class _LoginScreenState extends State<LoginScreen> {
  final _idController = TextEditingController(text: 'central-super-admin');
  String? _busy;
  String? _error;

  Future<void> _signIn(String centralUserId, {String? email, String? name}) async {
    setState(() {
      _busy = centralUserId;
      _error = null;
    });
    try {
      await context.read<Session>().signInDev(centralUserId, email: email, name: name);
    } catch (error) {
      if (mounted) setState(() => _error = error.toString());
    } finally {
      if (mounted) setState(() => _busy = null);
    }
  }

  @override
  void dispose() {
    _idController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(22, 28, 22, 32),
          children: [
            Row(
              children: [
                Container(
                  width: 44,
                  height: 44,
                  decoration: BoxDecoration(
                    color: AppColors.crimson,
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: const Icon(Icons.bloodtype, color: Colors.white, size: 26),
                ),
                const SizedBox(width: 10),
                const Text(
                  'RaktaSetu',
                  style: TextStyle(fontSize: 24, fontWeight: FontWeight.w800, letterSpacing: -0.5),
                ),
              ],
            ),
            const SizedBox(height: 34),
            const Text(
              'Blood availability,\nwithout the guesswork.',
              style: TextStyle(fontSize: 30, fontWeight: FontWeight.w800, height: 1.12, letterSpacing: -0.8),
            ),
            const SizedBox(height: 8),
            const Text(
              'Verified inventory. Emergency coordination. Consent-first donor data.',
              style: TextStyle(color: AppColors.inkMuted, height: 1.45),
            ),
            const SizedBox(height: 24),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('Development sign-in', style: TextStyle(fontWeight: FontWeight.w700)),
                    const SizedBox(height: 2),
                    const Text(
                      'Choose a seeded identity to explore a role.',
                      style: TextStyle(fontSize: 11, color: AppColors.inkMuted),
                    ),
                    const SizedBox(height: 10),
                    ..._identities.map(
                      (identity) => Padding(
                        padding: const EdgeInsets.only(bottom: 6),
                        child: InkWell(
                          borderRadius: BorderRadius.circular(12),
                          onTap: _busy != null ? null : () => _signIn(identity.id, email: identity.email, name: identity.label),
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                            decoration: BoxDecoration(
                              border: Border.all(color: AppColors.border),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Row(
                              children: [
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(identity.label, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
                                      Text(identity.hint, style: const TextStyle(fontSize: 10, color: AppColors.inkMuted)),
                                    ],
                                  ),
                                ),
                                _busy == identity.id
                                    ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2))
                                    : const Icon(Icons.arrow_forward_ios, size: 12, color: AppColors.inkMuted),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
                    const Divider(height: 22),
                    TextField(
                      controller: _idController,
                      decoration: const InputDecoration(labelText: 'Or enter a central user ID', isDense: true),
                    ),
                    const SizedBox(height: 8),
                    SizedBox(
                      width: double.infinity,
                      child: FilledButton(
                        onPressed: _busy != null ? null : () => _signIn(_idController.text.trim()),
                        child: _busy == _idController.text.trim()
                            ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                            : const Text('Sign in'),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            if (_error != null) ...[
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: AppColors.crimsonLight,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Text(
                  '$_error\n\nIs the API running? Start it with: npm run dev:api',
                  style: const TextStyle(color: AppColors.crimsonDark, fontSize: 12),
                ),
              ),
            ],
            const SizedBox(height: 18),
            const Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(Icons.lock_outline, size: 14, color: AppColors.teal),
                SizedBox(width: 6),
                Expanded(
                  child: Text(
                    'Production sign-in uses the central SaaS identity provider with OIDC + PKCE. RaktaSetu never sees your password.',
                    style: TextStyle(fontSize: 11, color: AppColors.inkMuted, height: 1.4),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
