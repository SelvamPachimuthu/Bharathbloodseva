import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/theme.dart';
import '../models/facility.dart';
import 'status_chip.dart';

class FacilityCard extends StatelessWidget {
  const FacilityCard({super.key, required this.facility});

  final Facility facility;

  Future<void> _launch(BuildContext context, Uri uri) async {
    final ok = await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (!ok && context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Could not open the link')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final isBank = facility.kind == 'blood-bank';
    final mapsQuery = facility.latitude != null && facility.longitude != null
        ? '${facility.latitude},${facility.longitude}'
        : facility.fullAddress;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  width: 38,
                  height: 38,
                  decoration: BoxDecoration(
                    color: AppColors.crimsonLight,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Icon(
                    isBank ? Icons.bloodtype_outlined : Icons.local_hospital_outlined,
                    color: AppColors.crimson,
                    size: 20,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    facility.name,
                    style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
                  ),
                ),
                if (isBank && facility.freshnessStatus != null)
                  FreshnessChip(status: facility.freshnessStatus!, updatedAt: facility.dataFreshnessAt),
              ],
            ),
            const SizedBox(height: 8),
            Text(
              facility.fullAddress,
              style: const TextStyle(fontSize: 12, color: AppColors.inkMuted, height: 1.35),
            ),
            if (facility.services.isNotEmpty) ...[
              const SizedBox(height: 8),
              Wrap(
                spacing: 5,
                runSpacing: 5,
                children: facility.services
                    .take(4)
                    .map(
                      (service) => Container(
                        padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                        decoration: BoxDecoration(
                          color: AppColors.sandDark,
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Text(
                          service.replaceAll('_', ' ').toLowerCase(),
                          style: const TextStyle(fontSize: 9, color: AppColors.inkMuted),
                        ),
                      ),
                    )
                    .toList(),
              ),
            ],
            if (!isBank && facility.hasBloodStorage)
              const Padding(
                padding: EdgeInsets.only(top: 6),
                child: Text('Blood storage available', style: TextStyle(fontSize: 10, color: AppColors.teal)),
              ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: () => _launch(context, Uri.parse('tel:${facility.emergencyPhone ?? facility.phone}')),
                    icon: const Icon(Icons.call_outlined, size: 15),
                    label: const Text('Call', style: TextStyle(fontSize: 12)),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: FilledButton.tonalIcon(
                    onPressed: () => _launch(
                      context,
                      Uri.parse('https://www.google.com/maps/search/?api=1&query=${Uri.encodeComponent(mapsQuery)}'),
                    ),
                    icon: const Icon(Icons.directions_outlined, size: 15),
                    label: const Text('Directions', style: TextStyle(fontSize: 12)),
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
