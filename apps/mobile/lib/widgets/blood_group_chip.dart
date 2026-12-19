import 'package:flutter/material.dart';

import '../core/format.dart';
import '../core/theme.dart';

class BloodGroupChip extends StatelessWidget {
  const BloodGroupChip({
    super.key,
    required this.group,
    this.selected = false,
    this.onTap,
    this.large = false,
  });

  final String group;
  final bool selected;
  final VoidCallback? onTap;
  final bool large;

  @override
  Widget build(BuildContext context) {
    final content = Container(
      alignment: Alignment.center,
      constraints: BoxConstraints(minWidth: large ? 52 : 40, minHeight: large ? 52 : 36),
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: selected ? AppColors.crimson : AppColors.crimsonLight,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: selected ? AppColors.crimson : AppColors.crimson.withOpacity(0.18)),
      ),
      child: Text(
        bloodGroupLabel(group),
        style: TextStyle(
          color: selected ? Colors.white : AppColors.crimsonDark,
          fontWeight: FontWeight.w800,
          fontSize: large ? 17 : 13,
        ),
      ),
    );
    if (onTap == null) return content;
    return InkWell(onTap: onTap, borderRadius: BorderRadius.circular(10), child: content);
  }
}
