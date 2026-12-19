import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/api_client.dart';
import '../core/format.dart';
import '../core/theme.dart';
import '../widgets/blood_group_chip.dart';
import '../widgets/empty_state.dart';
import '../widgets/status_chip.dart';

const _terminalStatuses = ['FULFILLED', 'UNFULFILLED', 'REJECTED', 'CANCELLED', 'EXPIRED'];

class RequestDetailScreen extends StatefulWidget {
  const RequestDetailScreen({super.key, required this.requestId});

  final String requestId;

  @override
  State<RequestDetailScreen> createState() => _RequestDetailScreenState();
}

class _RequestDetailScreenState extends State<RequestDetailScreen> {
  Future<Map<String, dynamic>>? _future;

  ApiClient get _api => context.read<ApiClient>();

  @override
  void initState() {
    super.initState();
    _future = _load();
  }

  Future<Map<String, dynamic>> _load() async {
    final result = await _api.get('/emergency-requests/${widget.requestId}');
    return (result as Map).cast<String, dynamic>();
  }

  void _reload() => setState(() => _future = _load());

  Future<void> _cancel() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Cancel this request?'),
        content: const Text('Active reservations made for this request will be released.'),
        actions: [
          TextButton(onPressed: () => Navigator.of(dialogContext).pop(false), child: const Text('Keep')),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: AppColors.crimson),
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: const Text('Cancel request'),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    try {
      await _api.post('/emergency-requests/${widget.requestId}/cancel', body: {});
      _reload();
    } catch (error) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error.toString())));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Request tracking'),
        actions: [IconButton(onPressed: _reload, icon: const Icon(Icons.refresh))],
      ),
      body: AsyncView<Map<String, dynamic>>(
        future: _future,
        onRetry: _reload,
        builder: (context, request) {
          final status = request['status'] as String? ?? '';
          final isRequester = request['isRequester'] as bool? ?? false;
          final canViewPatient = request['canViewPatientDetails'] as bool? ?? false;
          final responses = (request['responses'] as List? ?? const []).map((e) => (e as Map).cast<String, dynamic>()).toList();
          final events = (request['events'] as List? ?? const []).map((e) => (e as Map).cast<String, dynamic>()).toList();
          final hospital = (request['hospital'] as Map?)?.cast<String, dynamic>();

          return ListView(
            padding: const EdgeInsets.fromLTRB(18, 6, 18, 28),
            children: [
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          BloodGroupChip(group: request['bloodGroup'] as String, large: true),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(request['requestNumber'] as String, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
                                Text(
                                  '${titleCase(request['component'] as String)} · ${request['cityName'] ?? ''}',
                                  style: const TextStyle(fontSize: 11, color: AppColors.inkMuted),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      Wrap(
                        spacing: 6,
                        runSpacing: 6,
                        children: [
                          StatusChip(status: status),
                          StatusChip(status: request['urgency'] as String? ?? ''),
                          StatusChip(status: 'INFO', label: '${request['fulfilledUnits']}/${request['unitsRequired']} units'),
                        ],
                      ),
                      const SizedBox(height: 10),
                      _InfoRow(icon: Icons.local_hospital_outlined, text: hospital?['name'] as String? ?? 'Direct / patient request'),
                      _InfoRow(icon: Icons.schedule, text: 'Raised ${formatDate(request['createdAt'] as String?, withTime: true)}'),
                      if (request['slaDueAt'] != null) _InfoRow(icon: Icons.timer_outlined, text: 'SLA ${formatDate(request['slaDueAt'] as String?, withTime: true)}'),
                      if (isRequester && !_terminalStatuses.contains(status)) ...[
                        const SizedBox(height: 8),
                        OutlinedButton.icon(
                          onPressed: _cancel,
                          style: OutlinedButton.styleFrom(foregroundColor: AppColors.crimson),
                          icon: const Icon(Icons.close, size: 16),
                          label: const Text('Cancel request'),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 10),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('Patient information', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                      const SizedBox(height: 8),
                      if (canViewPatient)
                        ...[
                          _InfoRow(icon: Icons.person_outline, text: request['patientName'] as String? ?? '—'),
                          _InfoRow(icon: Icons.call_outlined, text: request['contactPhone'] as String? ?? '—'),
                          if (request['clinicalNotes'] != null)
                            _InfoRow(icon: Icons.notes_outlined, text: request['clinicalNotes'] as String),
                        ]
                      else
                        Container(
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(color: AppColors.sandDark, borderRadius: BorderRadius.circular(10)),
                          child: const Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Icon(Icons.shield_outlined, size: 14, color: AppColors.teal),
                              SizedBox(width: 6),
                              Expanded(
                                child: Text(
                                  'Patient details are limited for your role. The requester, treating hospital and platform administrators can see full details (access audited).',
                                  style: TextStyle(fontSize: 10, color: AppColors.inkMuted, height: 1.4),
                                ),
                              ),
                            ],
                          ),
                        ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 10),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('Facility responses', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                      const SizedBox(height: 6),
                      if (responses.isEmpty)
                        const Text('No facilities notified yet.', style: TextStyle(fontSize: 11, color: AppColors.inkMuted)),
                      ...responses.map(
                        (response) => Padding(
                          padding: const EdgeInsets.symmetric(vertical: 5),
                          child: Row(
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(response['facilityName'] as String? ?? 'Blood bank', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
                                    Text(
                                      response['respondedAt'] != null
                                          ? '${response['unitsConfirmed']} unit(s) · ${timeAgo(response['respondedAt'] as String)}'
                                          : 'Awaiting response',
                                      style: const TextStyle(fontSize: 10, color: AppColors.inkMuted),
                                    ),
                                  ],
                                ),
                              ),
                              StatusChip(status: response['status'] as String? ?? ''),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 10),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('Timeline', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                      const SizedBox(height: 8),
                      if (events.isEmpty) const Text('No events recorded.', style: TextStyle(fontSize: 11, color: AppColors.inkMuted)),
                      ...events.asMap().entries.map((entry) {
                        final event = entry.value;
                        return IntrinsicHeight(
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              Column(
                                children: [
                                  Container(
                                    width: 8,
                                    height: 8,
                                    margin: const EdgeInsets.only(top: 4),
                                    decoration: const BoxDecoration(color: AppColors.crimson, shape: BoxShape.circle),
                                  ),
                                  if (entry.key != events.length - 1)
                                    Expanded(child: Container(width: 2, color: AppColors.border)),
                                ],
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Padding(
                                  padding: const EdgeInsets.only(bottom: 12),
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(titleCase(event['eventType'] as String?), style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
                                      Text(
                                        '${event['fromStatus'] != null ? '${titleCase(event['fromStatus'] as String)} → ' : ''}${titleCase(event['toStatus'] as String?)} · ${formatDate(event['createdAt'] as String?, withTime: true)}',
                                        style: const TextStyle(fontSize: 9, color: AppColors.inkMuted),
                                      ),
                                      if (event['notes'] != null)
                                        Text(event['notes'] as String, style: const TextStyle(fontSize: 10, color: AppColors.inkMuted)),
                                    ],
                                  ),
                                ),
                              ),
                            ],
                          ),
                        );
                      }),
                    ],
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}

class _InfoRow extends StatelessWidget {
  const _InfoRow({required this.icon, required this.text});

  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 2),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 14, color: AppColors.crimson),
          const SizedBox(width: 6),
          Expanded(child: Text(text, style: const TextStyle(fontSize: 11, color: AppColors.inkMuted, height: 1.35))),
        ],
      ),
    );
  }
}
