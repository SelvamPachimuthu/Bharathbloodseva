import 'package:flutter/material.dart';

import '../core/format.dart';
import '../core/theme.dart';

class StatusChip extends StatelessWidget {
  const StatusChip({super.key, required this.status, this.label});

  final String status;
  final String? label;

  static Color colorFor(String status) {
    switch (status) {
      case 'FULFILLED':
      case 'CONFIRMED':
      case 'RESERVED':
      case 'RELEASED':
      case 'ACTIVE':
        return AppColors.teal;
      case 'SEARCHING':
      case 'PARTIALLY_FULFILLED':
      case 'RESERVED_HOLD':
      case 'URGENT':
        return AppColors.amber;
      case 'REJECTED':
      case 'UNFULFILLED':
      case 'CRITICAL':
      case 'UNAVAILABLE':
        return AppColors.crimson;
      default:
        return AppColors.inkMuted;
    }
  }

  @override
  Widget build(BuildContext context) {
    final color = colorFor(status);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: color.withOpacity(0.1),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        label ?? titleCase(status),
        style: TextStyle(color: color, fontSize: 10, fontWeight: FontWeight.w700),
      ),
    );
  }
}

class FreshnessChip extends StatelessWidget {
  const FreshnessChip({super.key, required this.status, this.updatedAt});

  final String status;
  final String? updatedAt;

  @override
  Widget build(BuildContext context) {
    final color = switch (status) {
      'FRESH' => AppColors.teal,
      'AGING' => AppColors.amber,
      'STALE' => AppColors.crimson,
      _ => AppColors.inkMuted,
    };
    final label = switch (status) {
      'FRESH' => 'Fresh data',
      'AGING' => 'Aging data',
      'STALE' => 'Stale data',
      _ => 'No update',
    };
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(width: 6, height: 6, decoration: BoxDecoration(color: color, shape: BoxShape.circle)),
        const SizedBox(width: 5),
        Text(
          updatedAt == null ? label : '$label · ${timeAgo(updatedAt)}',
          style: TextStyle(color: color, fontSize: 10, fontWeight: FontWeight.w500),
        ),
      ],
    );
  }
}
