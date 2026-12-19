import 'package:intl/intl.dart';

String formatDate(String? iso, {bool withTime = false}) {
  if (iso == null || iso.isEmpty) return '—';
  final date = DateTime.tryParse(iso)?.toLocal();
  if (date == null) return '—';
  return DateFormat(withTime ? 'dd MMM yyyy, hh:mm a' : 'dd MMM yyyy').format(date);
}

String timeAgo(String? iso) {
  if (iso == null) return '—';
  final date = DateTime.tryParse(iso);
  if (date == null) return '—';
  final diff = DateTime.now().difference(date);
  if (diff.inMinutes < 1) return 'just now';
  if (diff.inMinutes < 60) return '${diff.inMinutes} min ago';
  if (diff.inHours < 24) return '${diff.inHours} hr ago';
  if (diff.inDays < 30) return '${diff.inDays} day${diff.inDays == 1 ? '' : 's'} ago';
  return formatDate(iso);
}

String titleCase(String? value) {
  if (value == null || value.isEmpty) return '—';
  return value
      .toLowerCase()
      .split(RegExp(r'[_\s-]+'))
      .where((part) => part.isNotEmpty)
      .map((part) => part[0].toUpperCase() + part.substring(1))
      .join(' ');
}

String bloodGroupLabel(String group) {
  const labels = {
    'A_POSITIVE': 'A+',
    'A_NEGATIVE': 'A−',
    'B_POSITIVE': 'B+',
    'B_NEGATIVE': 'B−',
    'AB_POSITIVE': 'AB+',
    'AB_NEGATIVE': 'AB−',
    'O_POSITIVE': 'O+',
    'O_NEGATIVE': 'O−',
  };
  return labels[group] ?? group;
}

const bloodGroups = [
  'A_POSITIVE',
  'A_NEGATIVE',
  'B_POSITIVE',
  'B_NEGATIVE',
  'AB_POSITIVE',
  'AB_NEGATIVE',
  'O_POSITIVE',
  'O_NEGATIVE',
];

const bloodComponents = [
  'WHOLE_BLOOD',
  'PACKED_RED_CELLS',
  'PLATELET_CONCENTRATE',
  'PLATELET_APHERESIS',
  'FRESH_FROZEN_PLASMA',
  'PLASMA_APHERESIS',
  'CRYOPRECIPITATE',
  'WHITE_BLOOD_CELLS',
];
