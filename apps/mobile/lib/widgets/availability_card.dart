import 'package:flutter/material.dart';

import '../core/format.dart';
import '../core/theme.dart';
import '../models/availability.dart';
import 'blood_group_chip.dart';
import 'status_chip.dart';

class AvailabilityCard extends StatelessWidget {
  const AvailabilityCard({super.key, required this.bucket});

  final AvailabilityBucket bucket;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Row(
          children: [
            BloodGroupChip(group: bucket.bloodGroup),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(bucket.cityName, style: const TextStyle(fontWeight: FontWeight.w600)),
                  Text(
                    '${titleCase(bucket.component)} · ${bucket.facilityCount} bank(s)',
                    style: const TextStyle(fontSize: 11, color: AppColors.inkMuted),
                  ),
                  const SizedBox(height: 3),
                  FreshnessChip(status: bucket.freshnessStatus, updatedAt: bucket.dataFreshnessAt),
                ],
              ),
            ),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(
                  '${bucket.availableUnits}',
                  style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w700, color: AppColors.teal),
                ),
                const Text('units', style: TextStyle(fontSize: 9, color: AppColors.inkMuted, letterSpacing: 0.6)),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
