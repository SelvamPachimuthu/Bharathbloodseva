import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/api_client.dart';
import '../core/theme.dart';
import '../models/notification_item.dart';
import '../widgets/empty_state.dart';

class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  Future<List<NotificationItem>>? _future;

  ApiClient get _api => context.read<ApiClient>();

  @override
  void initState() {
    super.initState();
    _future = _load();
  }

  Future<List<NotificationItem>> _load() async {
    final result = await _api.get('/notifications');
    return (result as List).map((entry) => NotificationItem.fromJson((entry as Map).cast<String, dynamic>())).toList();
  }

  void _reload() => setState(() => _future = _load());

  Future<void> _markRead(NotificationItem item) async {
    if (item.isRead) return;
    await _api.post('/notifications/${item.id}/read');
    _reload();
  }

  Future<void> _markAll() async {
    await _api.post('/notifications/read-all');
    _reload();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Notifications'),
        actions: [TextButton(onPressed: _markAll, child: const Text('Mark all read'))],
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(18, 6, 18, 28),
        children: [
          AsyncView<List<NotificationItem>>(
            future: _future,
            onRetry: _reload,
            builder: (context, items) {
              if (items.isEmpty) {
                return const EmptyState(icon: Icons.notifications_none, title: 'No notifications', message: 'Emergency updates and facility responses appear here.');
              }
              return Column(
                children: items
                    .map(
                      (item) => Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: Card(
                          child: ListTile(
                            onTap: () => _markRead(item),
                            leading: Icon(
                              item.channel == 'PUSH'
                                  ? Icons.phone_android
                                  : item.channel == 'SMS'
                                      ? Icons.sms_outlined
                                      : item.channel == 'EMAIL'
                                          ? Icons.mail_outline
                                          : Icons.notifications_none,
                              color: item.isRead ? AppColors.inkMuted : AppColors.crimson,
                            ),
                            title: Text(item.title, style: TextStyle(fontWeight: item.isRead ? FontWeight.w500 : FontWeight.w700, fontSize: 13)),
                            subtitle: Padding(
                              padding: const EdgeInsets.only(top: 2),
                              child: Text(item.body, style: const TextStyle(fontSize: 11, color: AppColors.inkMuted, height: 1.4)),
                            ),
                            trailing: !item.isRead
                                ? Container(width: 8, height: 8, decoration: const BoxDecoration(color: AppColors.crimson, shape: BoxShape.circle))
                                : null,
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
    );
  }
}
