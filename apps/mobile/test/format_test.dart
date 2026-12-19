import 'package:flutter_test/flutter_test.dart';
import 'package:raktasetu_mobile/core/format.dart';

void main() {
  test('blood group labels use the eight standard groups', () {
    expect(bloodGroups, hasLength(8));
    expect(bloodGroupLabel('O_NEGATIVE'), 'O−');
    expect(bloodGroupLabel('AB_POSITIVE'), 'AB+');
  });

  test('titleCase formats enum-like values', () {
    expect(titleCase('PACKED_RED_CELLS'), 'Packed Red Cells');
    expect(titleCase('SEARCHING'), 'Searching');
    expect(titleCase(null), '—');
  });
}
