import 'package:flutter_test/flutter_test.dart';
import 'package:flutter/services.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('Original prototype and images are bundled for offline use', () async {
    final html = await rootBundle.loadString(
      'FreightMobilePrototype/index.html',
    );
    expect(html, contains('<title>Грузовой кабинет</title>'));
    expect(html, contains('id="mapLink"'));
    expect(html, contains('src="egov-mock.js"'));
    final mock = await rootBundle.loadString(
      'FreightMobilePrototype/egov-mock.js',
    );
    expect(mock, contains('class MockEgovService'));
    expect(mock, contains('DEMO-000001'));
    for (final name in [
      'profile-portrait.webp',
      'vehicle-truck.webp',
      'egov-logo.png',
      'tonna-mark.svg',
      'document-identity.svg',
      'document-vehicle.svg',
      'document-licence.svg',
    ]) {
      final bytes = await rootBundle.load(
        'FreightMobilePrototype/assets/$name',
      );
      expect(bytes.lengthInBytes, greaterThan(0));
    }
  });
}
