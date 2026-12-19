import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/api_client.dart';
import '../core/format.dart';
import '../core/theme.dart';
import '../models/emergency_request.dart';
import '../widgets/blood_group_chip.dart';
import '../widgets/empty_state.dart';
import '../widgets/status_chip.dart';
import 'request_detail_screen.dart';

class RequestsScreen extends StatefulWidget {
  const RequestsScreen({super.key});

  @override
  State<RequestsScreen> createState() => _RequestsScreenState();
}

class _RequestsScreenState extends State<RequestsScreen> {
  Future<List<EmergencyRequestSummary>>? _future;

  ApiClient get _api => context.read<ApiClient>();

  @override
  void initState() {
    super.initState();
    _future = _load();
  }

  Future<List<EmergencyRequestSummary>> _load() async {
    final result = await _api.get('/emergency-requests', query: {'pageSize': '50'});
    final items = ((result as Map)['items'] as List? ?? const []);
    return items.map((entry) => EmergencyRequestSummary.fromJson((entry as Map).cast<String, dynamic>())).toList();
  }

  void _reload() => setState(() => _future = _load());

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('My requests'),
        actions: [IconButton(onPressed: _reload, icon: const Icon(Icons.refresh), tooltip: 'Refresh')],
      ),
      body: RefreshIndicator(
        onRefresh: () async => _reload(),
        child: ListView(
          padding: const EdgeInsets.fromLTRB(18, 6, 18, 28),
          children: [
            const Text(
              'Track requests you raised, your hospital requests and requests your facility was asked to serve.',
              style: TextStyle(fontSize: 12, color: AppColors.inkMuted, height: 1.4),
            ),
            const SizedBox(height: 12),
            AsyncView<List<EmergencyRequestSummary>>(
              future: _future,
              onRetry: _reload,
              builder: (context, requests) {
                if (requests.isEmpty) {
                  return const EmptyState(
                    icon: Icons.receipt_long_outlined,
                    title: 'No blood requests yet',
                    message: 'Raise an emergency request from the Emergency tab and it will appear here.',
                  );
                }
                return Column(
                  children: requests
                      .map(
                        (request) => Padding(
                          padding: const EdgeInsets.only(bottom: 8),
                          child: Card(
                            child: InkWell(
                              borderRadius: BorderRadius.circular(16),
                              onTap: () async {
                                await Navigator.of(context).push(
                                  MaterialPageRoute<void>(
                                    builder: (_) => RequestDetailScreen(requestId: request.id),
                                  ),
                                );
                                if (mounted) _reload();
                              },
                              child: Padding(
                                padding: const EdgeInsets.all(12),
                                child: Column(
                                  children: [
                                    Row(
                                      children: [
                                        BloodGroupChip(group: request.bloodGroup),
                                        const SizedBox(width: 10),
                                        Expanded(
                                          child: Column(
                                            crossAxisAlignment: CrossAxisAlignment.start,
                                            children: [
                                              Text(request.requestNumber, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                                              Text(
                                                '${titleCase(request.component)} · ${request.cityName ?? ''}',
                                                style: const TextStyle(fontSize: 10, color: AppColors.inkMuted),
                                              ),
                                            ],
                                          ),
                                        ),
                                        StatusChip(status: request.status),
                                      ],
                                    ),
                                    const SizedBox(height: 8),
                                    Row(
                                      children: [
                                        StatusChip(status: request.urgency),
                                        const SizedBox(width: 6),
                                        Text(
                                          '${request.fulfilledUnits}/${request.unitsRequired} fulfilled',
                                          style: const TextStyle(fontSize: 10, color: AppColors.inkMuted),
                                        ),
                                        const Spacer(),
                                        Text(formatDate(request.createdAt), style: const TextStyle(fontSize: 10, color: AppColors.inkMuted)),
                                        const Icon(Icons.chevron_right, size: 16, color: AppColors.inkMuted),
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ),
                        ),
                      )
                      .toList(),
                );
              },
            ),
          ],
        ),
      ),
    );
  }
}
