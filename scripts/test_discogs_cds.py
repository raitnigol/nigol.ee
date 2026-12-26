"""Offline tests. Run with python3 scripts/test_discogs_cds.py."""

import gzip
import io
import json
import os
import tempfile
import unittest
import urllib.error
from contextlib import ExitStack, redirect_stderr, redirect_stdout
from pathlib import Path
from unittest.mock import Mock, patch

import discogs_cds as app


def release():
    return {
        'id': 42, 'master_id': 3, 'title': 'Öö', 'year': 2001, 'released': '2001-02-00',
        'artists': [{'id': 4, 'name': 'Artist (2)', 'anv': 'Artist', 'join': '&'}],
        'uri': 'https://www.discogs.com/release/42', 'country': 'Estonia',
        'formats': [{'name': 'CD', 'qty': '2', 'text': 'Silver', 'descriptions': ['Album']}],
        'labels': [{'id': 4, 'name': 'Label', 'catno': '001', 'thumbnail_url': 'omit'}],
        'companies': [{'name': 'Publisher', 'entity_type_name': 'Published By'},
                      {'name': 'Plant', 'entity_type_name': 'Glass Mastered At', 'catno': '00'}],
        'identifiers': [{'type': 'Barcode', 'value': '0012345'},
                        {'type': 'Matrix / Runout', 'value': 'A 01', 'description': 'Variant 1'},
                        {'type': 'Matrix / Runout', 'value': 'A 02', 'description': 'Variant 2'},
                        {'type': 'Mastering SID Code', 'value': 'IFPI 0000'},
                        {'type': 'Mould SID Code', 'value': 'IFPI 0001'}],
        'notes': 'Jewel case.\nSecond pressing.',
        'images': [{'type': 'secondary', 'uri': 'back'}, {'type': 'primary', 'uri': 'front'}],
        'tracklist': [
            {'type_': 'heading', 'title': 'Disc 1'},
            {'type_': 'track', 'position': '1-01', 'title': 'First', 'duration': '3:04',
             'extraartists': [{'name': 'Guest', 'role': 'Featuring, Vocals'},
                              {'name': 'Writer', 'role': 'Written-By'}]},
            {'type_': 'index', 'title': 'Suite', 'sub_tracks': [
                {'position': '2a', 'title': 'Part one', 'artists': [{'name': 'Duo'}]}]},
        ],
        'community': {'have': 93}, 'videos': [{'title': 'Omit'}], 'unknown_future_field': 'raw only',
    }


def response(obj):
    body = io.BytesIO(json.dumps(obj).encode())
    body.headers = {}
    return body


class ExportTests(unittest.TestCase):
    def setUp(self):
        stack = ExitStack()
        self.addCleanup(stack.close)
        self.root = Path(stack.enter_context(tempfile.TemporaryDirectory()))
        self.logs = io.StringIO()
        stack.enter_context(redirect_stdout(self.logs))
        stack.enter_context(redirect_stderr(self.logs))
        self.api = Mock()
        self.token = 'offline-test-only'
        self.pause = Mock()
        self.saved = self.root / 'config' / 'discogs.token'
        stack.enter_context(patch.object(app, 'TOKEN_PATH', self.saved))
        stack.enter_context(patch.dict(os.environ, {'DISCOGS_TOKEN': ''}))

    def run_batch(self, ids, *responses):
        self.api.open.side_effect = responses
        self.paths = app.output_paths(self.root, False)
        return app.run(ids, self.token, self.paths, self.api, pause=self.pause)

    def read_pair(self):
        raw, compact = self.paths
        return app.read_raw(raw), json.loads(compact.read_bytes())

    def test_exact_ids_only(self):
        values = ['https://www.discogs.com/release/42-Example-2026?x=3', '[r42], 13']
        self.assertEqual(app.parse_ids(values), [42, 42, 13])
        for bad in ('https://www.discogs.com/master/42', 'https://example.org/release/42', '0'):
            with self.assertRaises(ValueError):
                app.parse_ids([bad])

    def test_one_fetch_per_release_in_first_seen_order(self):
        ids = app.parse_ids(['https://www.discogs.com/release/42-Example', '13,42;[r13]', '[r=42]'])
        first = release()
        second = {**release(), 'id': 13, 'formats': [{'name': 'Vinyl', 'qty': '2'}]}
        self.assertEqual(self.run_batch(ids, response(first), response(second)), 0)
        requests = [call.args[0].full_url for call in self.api.open.call_args_list]
        self.assertEqual(requests, [app.API + '42', app.API + '13'])
        self.pause.assert_called_once_with(1.15)
        full, brief = self.read_pair()
        for data in (full, brief):
            self.assertEqual(data['requested_ids'], [42, 13])
            self.assertEqual(data['copy_counts'], {'42': 3, '13': 2})
            self.assertEqual(data['total_copies'], 5)
            self.assertEqual(data['unique_releases'], 2)
            self.assertEqual(data['review'], [])
        self.assertEqual(full['releases'], [first, second])
        self.assertEqual([r['copies'] for r in brief['releases']], [3, 2])
        self.assertIn('Vinyl', self.logs.getvalue())

    def test_vinyl_keeps_other_review_flags(self):
        obj = {**release(), 'formats': [{'name': 'Vinyl', 'qty': '2',
                                         'descriptions': ['LP', 'Unofficial Release']}],
               'identifiers': []}
        self.run_batch([42], response(obj))
        full, brief = self.read_pair()
        self.assertEqual(brief['releases'][0]['copies'], 1)
        self.assertEqual(brief['releases'][0]['formats'], obj['formats'])
        self.assertEqual(full['review'], [{'id': 42, 'flags': ['unofficial', 'no barcode listed']}])
        self.assertEqual(brief['review'], full['review'])
        self.assertIn('check format', app.flags({**obj, 'formats': []}))

    def test_archive_and_compact_projection(self):
        original = release()
        self.assertEqual(self.run_batch([42], response(original)), 0)
        full, brief = self.read_pair()
        self.assertEqual(full['releases'], [original])
        self.assertEqual(brief['schema'], app.COMPACT_SCHEMA)
        for key in ('requested_ids', 'complete', 'updated_utc', 'errors', 'pending_ids', 'review'):
            self.assertEqual(brief[key], full[key])
        item = brief['releases'][0]
        for key in ('id', 'master_id', 'uri', 'title', 'year', 'released', 'country', 'artists',
                    'notes', 'formats', 'identifiers'):
            self.assertEqual(item[key], original[key])
        self.assertEqual(item['labels'], [{'name': 'Label', 'id': 4, 'catno': '001'}])
        self.assertEqual(item['manufacturing'], original['companies'][1:])
        self.assertEqual(item['cover'], 'front')
        self.assertNotIn('cover_is_fallback', item)
        self.assertEqual(item['track_count'], 2)
        self.assertEqual(item['tracklist'][0], original['tracklist'][0])
        self.assertEqual(item['tracklist'][1], {'position': '1-01', 'title': 'First',
                                               'duration': '3:04', 'featuring': ['Guest']})
        self.assertEqual(item['tracklist'][2], original['tracklist'][2])
        self.assertFalse({'unknown_future_field', 'videos', 'community', 'images'} & item.keys())
        self.assertNotIn('Writer', self.paths[1].read_text(encoding='utf-8'))
        if os.name == 'posix':
            for path in self.paths:
                self.assertEqual(path.stat().st_mode & 0o777, 0o600)

    def test_unofficial_and_cover_fallback(self):
        obj = release()
        obj['formats'] = [{'name': 'CDr', 'descriptions': ['Unofficial Release']}]
        obj['images'].pop()
        obj['identifiers'] = []
        self.run_batch([42], response(obj))
        full, brief = self.read_pair()
        self.assertEqual(brief['review'], full['review'])
        self.assertEqual(set(brief['review'][0]['flags']),
                         {'unofficial', 'CD-R', 'no barcode listed', 'check format'})
        self.assertTrue(brief['releases'][0]['cover_is_fallback'])
        self.assertEqual(brief['releases'][0]['cover'], 'back')

    def test_offline_roundtrip_and_no_overwrite(self):
        self.run_batch([42, 42], response(release()))
        raw, compact = self.paths
        before = raw.read_bytes()
        with patch.object(app.urllib.request, 'build_opener', side_effect=AssertionError), \
                patch.object(app.getpass, 'getpass', side_effect=AssertionError):
            self.assertEqual(app.main(['--from-raw', str(raw), '--output-dir', str(self.root),
                                       '--plain-raw']), 0)
        plain, = self.root.glob('*-raw.json')
        self.assertEqual(plain.read_bytes(), gzip.decompress(before))
        self.assertEqual(app.read_raw(plain), app.read_raw(raw))
        self.assertEqual(raw.read_bytes(), before)
        self.assertEqual(len(list(self.root.glob('*-compact.json'))), 2)
        with self.assertRaises(ValueError):
            app.read_raw(compact)
        invalid = self.root / 'bad.json'
        invalid.write_text(json.dumps({**app.read_raw(raw), 'requested_ids': [88]}))
        with self.assertRaises(ValueError):
            app.read_raw(invalid)

    def test_rebuild_legacy_export_offline_with_absolute_counts(self):
        vinyl = {**release(), 'formats': [{'name': 'Vinyl'}], 'identifiers': []}
        legacy = {'schema': app.RAW_SCHEMA, 'source': 'Discogs', 'requested_ids': [42, 43],
                  'releases': [vinyl, {**release(), 'id': 43}], 'complete': True,
                  'review': [{'id': 42, 'flags': ['check format', 'no barcode listed']}],
                  'errors': [], 'pending_ids': []}
        path = self.root / 'old.json'
        before = json.dumps(legacy).encode()
        path.write_bytes(before)
        self.assertEqual(app.rebuild(legacy, [])['copy_counts'], {'42': 1, '43': 1})
        with patch.object(app, 'load_token', side_effect=AssertionError), \
                patch.object(app.urllib.request, 'build_opener', side_effect=AssertionError):
            self.assertEqual(app.main(['--from-raw', str(path), '--copies', '42=3',
                                       '--output-dir', str(self.root)]), 0)
        self.assertEqual(path.read_bytes(), before)
        raw, = self.root.glob('*-raw.json.gz')
        compact, = self.root.glob('*-compact.json')
        full, brief = app.read_raw(raw), json.loads(compact.read_bytes())
        self.assertEqual(full['releases'], legacy['releases'])
        self.assertEqual(app.rebuild(full, ['42=3']), full)
        for data in (full, brief):
            self.assertEqual(data['copy_counts'], {'42': 3, '43': 1})
            self.assertEqual(data['total_copies'], 4)
            self.assertEqual(data['review'], [{'id': 42, 'flags': ['no barcode listed']}])
        self.assertEqual([r['copies'] for r in brief['releases']], [3, 1])

    def test_reject_inconsistent_counts_or_bad_overrides(self):
        self.run_batch([42], response(release()))
        full, _ = self.read_pair()
        for changes in ({'copy_counts': {}}, {'copy_counts': {'13': 1}},
                        {'copy_counts': {'42': True}}, {'copy_counts': {'42': -1}},
                        {'unique_releases': 2}, {'total_copies': 2}):
            invalid = self.root / 'bad.json'
            invalid.write_text(json.dumps({**full, **changes}))
            with self.assertRaises(ValueError):
                app.read_raw(invalid)
        for pairs in (['42=0'], ['13=1'], ['42=-2'], ['42=1', '42=2']):
            with self.assertRaises(ValueError):
                app.rebuild(full, pairs)

    def test_interruption_preserves_progress(self):
        with self.assertRaises(KeyboardInterrupt):
            self.run_batch([42, 43, 42, 43, 43], response(release()), KeyboardInterrupt())
        for data in self.read_pair():
            self.assertFalse(data['complete'])
            self.assertEqual(data['pending_ids'], [43])
            self.assertEqual(data['copy_counts'], {'42': 2, '43': 3})
            self.assertEqual([r['id'] for r in data['releases']], [42])

    def test_retry_and_wrong_release(self):
        limit = urllib.error.HTTPError(app.API + '42', 429, 'Slow down', {'Retry-After': '8'}, None)
        self.assertEqual(self.run_batch([42, 43, 43], limit, response(release()), response(release())), 1)
        self.pause.assert_any_call(8)
        self.assertIn('43 43', self.logs.getvalue())
        for data in self.read_pair():
            self.assertFalse(data['complete'])
            self.assertEqual(data['errors'][0]['id'], 43)
            self.assertEqual(data['copy_counts']['43'], 2)
            self.assertEqual(len(data['releases']), 1)

    def test_save_reuse_replace_and_forget(self):
        with patch.object(app.getpass, 'getpass', return_value=self.token), \
                patch.object(app.urllib.request, 'build_opener', side_effect=AssertionError):
            self.assertEqual(app.main(['--save-token']), 0)
        self.assertEqual(self.saved.read_text().strip(), self.token)
        if os.name == 'posix':
            self.assertEqual(self.saved.stat().st_mode & 0o777, 0o600)
            self.assertEqual(self.saved.parent.stat().st_mode & 0o777, 0o700)
        self.api.open.return_value = response(release())
        with patch.object(app.getpass, 'getpass', side_effect=AssertionError), \
                patch.object(app.urllib.request, 'build_opener', return_value=self.api):
            self.assertEqual(app.main(['--output-dir', str(self.root), '42', '42']), 0)
        self.api.open.assert_called_once()
        request = self.api.open.call_args.args[0]
        self.assertEqual(request.get_header('Authorization'), 'Discogs token=' + self.token)
        self.assertNotIn(self.token, request.full_url)
        for path in self.root.glob('discogs-cds-*'):
            data = path.read_bytes()
            self.assertNotIn(self.token.encode(), gzip.decompress(data) if path.suffix == '.gz' else data)
        with patch.dict(os.environ, {'DISCOGS_TOKEN': 'override-only'}):
            self.assertEqual(app.load_token(), 'override-only')
        with patch.object(app.getpass, 'getpass', return_value='bad'):
            with self.assertRaises(ValueError):
                app.main(['--save-token'])
        self.assertEqual(app.load_token(), self.token)
        with patch.object(app.getpass, 'getpass', return_value='replacement-only'):
            app.main(['--save-token'])
        self.assertEqual(app.load_token(), 'replacement-only')
        self.assertEqual(app.main(['--forget-token']), 0)
        self.assertFalse(self.saved.exists())
        with patch.object(app.getpass, 'getpass', return_value=self.token):
            self.assertEqual(app.load_token(), self.token)
        self.assertFalse(self.saved.exists())
        self.assertNotIn(self.token, self.logs.getvalue())
        self.assertNotIn('replacement-only', self.logs.getvalue())

    @unittest.skipUnless(os.name == 'posix', 'Unix file permissions')
    def test_reject_exposed_and_symlinked_tokens(self):
        self.saved.parent.mkdir(mode=0o700)
        self.saved.write_text(self.token)
        self.saved.chmod(0o644)
        with self.assertRaises(ValueError):
            app.load_token()
        self.saved.chmod(0o600)
        other = self.saved.rename(self.root / 'other')
        self.saved.symlink_to(other)
        with self.assertRaises((ValueError, OSError)):
            app.load_token()
        app.main(['--forget-token'])
        self.assertEqual(other.read_text(), self.token)

    def test_reject_echoed_token(self):
        bad = {**release(), 'notes': self.token}
        self.assertEqual(self.run_batch([42, 43], response(bad)), 1)
        self.api.open.assert_called_once()
        for data in self.read_pair():
            self.assertNotIn(self.token, json.dumps(data))
            self.assertEqual(data['pending_ids'], [43])
            self.assertEqual(data['releases'], [])
        self.assertNotIn(self.token, self.logs.getvalue())


if __name__ == '__main__':
    unittest.main()
