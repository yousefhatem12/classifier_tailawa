import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:tilawa_sdk/tilawa_sdk.dart';

void main() {
  test('replays shared tajweed nun/tanwin session-events fixture with TS parity', () {
    final file = File('../../fixtures/tajweed-nun-tanwin/session-events.json');
    final doc = jsonDecode(file.readAsStringSync()) as Map<String, Object?>;
    final rawEvents = (doc['events'] as List).cast<Map<String, Object?>>();

    final parsed = [for (final raw in rawEvents) TilawaEvent.parse(jsonEncode(raw))];
    expect(parsed.length, rawEvents.length);

    final pos = parsed.whereType<PositionEvent>().first;
    expect(pos.tajweedSpans.length, 1);
    expect(pos.tajweedSpans.first.rule, 'idgham_no_ghunnah');
    expect(pos.tajweedSpans.first.boundary, 'cross_word');
    expect(pos.tajweedSpans.first.expectedGhunnahCounts, 0);
    expect(pos.tajweedSpans.first.toJson()['rule'], 'idgham_no_ghunnah');

    final latest = <String, CheckerEvent>{};
    for (final e in parsed.whereType<CheckerEvent>()) {
      latest[e.id] = e;
    }
    expect(latest['tajweed-1']?.state, 'resolved');
    expect(latest['tajweed-1']?.tajweed?.rule, 'iqlab');
    expect(latest['tajweed-1']?.tajweedMode, 'enforce');
    expect(latest['tajweed-2']?.state, 'confirmed');
    expect(latest['tajweed-2']?.tajweed?.rule, 'ikhfa_haqiqi');
  });

  test('TajweedSpan round-trips all rules from rules-corpus.json', () {
    final file = File('../../fixtures/tajweed-nun-tanwin/rules-corpus.json');
    final doc = jsonDecode(file.readAsStringSync()) as Map<String, Object?>;
    final cases = (doc['cases'] as List).cast<Map<String, Object?>>();
    expect(cases.length, 8);
    for (final c in cases) {
      for (final raw in (c['expected'] as List).cast<Map<String, Object?>>()) {
        final span = TajweedSpan.fromJson(raw);
        expect(span.toJson()['rule'], raw['rule']);
      }
    }
  });

  test('TajweedPolicy serializes all nunSakinahTanwin modes', () {
    expect(const TajweedPolicy().toMap(), {'nunSakinahTanwin': 'off'});
    expect(const TajweedPolicy(nunSakinahTanwin: TajweedNunSakinahMode.warn).toMap(), {'nunSakinahTanwin': 'warn'});
    expect(const TajweedPolicy(nunSakinahTanwin: TajweedNunSakinahMode.enforce).toMap(), {'nunSakinahTanwin': 'enforce'});
  });
}
