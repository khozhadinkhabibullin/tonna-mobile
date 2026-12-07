import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

void main() {
  test('Release manifest includes permission required to initialize WebView', () {
    final manifest = File('android/app/src/main/AndroidManifest.xml')
        .readAsStringSync();
    expect(
      manifest,
      matches(
        RegExp(
          r'<uses-permission\s+android:name="android.permission.INTERNET"\s*/>',
        ),
      ),
    );
    expect(manifest, contains('android:label="Tonna Demo"'));
  });
}
