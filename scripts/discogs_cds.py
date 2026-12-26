#!/usr/bin/env python3
"""Export Discogs releases for collection review. Python 3.9+, standard library.

python3 discogs_cds.py                   # paste links, then a blank line
python3 discogs_cds.py --file links.txt   # links or IDs separated by whitespace
python3 discogs_cds.py ID [ID ...]        # release IDs or links as arguments
python3 discogs_cds.py --from-raw OLD.json  # offline, also accepts .json.gz
python3 discogs_cds.py --save-token       # enter or replace a local token
python3 discogs_cds.py --forget-token     # delete the saved token

Each occurrence is one owned copy. Repeated IDs share a single lookup.
Share the *-compact.json file. Keep *-raw.json.gz as a full local backup.
Both go to ~/Downloads by default. Each run uses new filenames.

Use a personal access token from https://www.discogs.com/settings/developers.
Priority: DISCOGS_TOKEN, saved token, hidden prompt. Never share the token.
Only GET /releases/{id} is requested. This file never modifies any collection.
Review the compact file before adding a release to Record Room.
"""
import argparse
from collections import Counter
import datetime as dt
import getpass
import gzip
import http.client
import json
import os
from pathlib import Path
import re
import stat
import sys
import tempfile
import time
import urllib.error
import urllib.request
import warnings
import zlib

API = 'https://api.discogs.com/releases/'
TOKEN_PATH = Path.home() / '.config' / 'nigol.ee' / 'discogs.token'
RAW_SCHEMA = 'discogs-release-export-v1'
COMPACT_SCHEMA = 'discogs-release-compact-v1'
MANUFACTURING = {
    'Glass Mastered At', 'Pressed By', 'Manufactured By', 'Made By',
    'Lacquer Cut At', 'Mastered At', 'Duplicated By', 'Manufactured For',
}
LINK = re.compile(
    r'https?://(?:www\.|api\.)?discogs\.com/(?:[a-z]{2}(?:-[a-z]{2})?/)?'
    r'releases?/([1-9][0-9]{0,11})(?=[-/?#]|$)', re.I
)
PLAIN = re.compile(r'(?:\[r=?([1-9][0-9]{0,11})\]|([1-9][0-9]{0,11}))', re.I)


def parse_ids(values):
    """Treat the entire URL as one input, never a slug, master ID or query parameter."""
    ids = []
    for value in values:
        for item in re.split(r'[\s,;]+', value.strip()):
            if not item:
                continue
            md = re.fullmatch(r'\[.*?\]\((https?://[^ ]+)\)', item, re.I)
            if md:
                item = md.group(1)
            match = LINK.match(item) or PLAIN.fullmatch(item)
            if not match:
                raise ValueError('Use a Discogs release link, [r123] code or numeric release ID. '
                                 'Master links are invalid.')
            ids.append(int(next(g for g in match.groups() if g)))
    if not ids:
        raise ValueError('No releases supplied.')
    return ids


def validated_token(value):
    token = value.strip()
    if not re.fullmatch(r'[A-Za-z0-9._~-]{12,256}', token):
        raise ValueError('Expected a Discogs personal access token.')
    return token


def prompt_token():
    print('Personal access token: https://www.discogs.com/settings/developers')
    with warnings.catch_warnings():
        warnings.simplefilter('error', getpass.GetPassWarning)
        try:
            return validated_token(getpass.getpass('Discogs token (hidden): '))
        except getpass.GetPassWarning:
            raise ValueError('Hidden input unavailable. Run in an interactive terminal.') from None


def check_token_directory():
    info = TOKEN_PATH.parent.lstat()
    if (not stat.S_ISDIR(info.st_mode)
            or (os.name == 'posix' and (info.st_uid != os.getuid() or info.st_mode & 0o022))):
        raise ValueError(f'Use a private directory you own for {TOKEN_PATH.parent}.')


def load_token():
    override = os.environ.get('DISCOGS_TOKEN', '').strip()
    if override:
        return validated_token(override)
    try:
        check_token_directory()
        flags = os.O_RDONLY | getattr(os, 'O_NOFOLLOW', 0) | getattr(os, 'O_NONBLOCK', 0)
        fd = os.open(TOKEN_PATH, flags)
    except FileNotFoundError:
        print('Using a one-time token. Run with --save-token to store it for future exports.')
        return prompt_token()
    with os.fdopen(fd, 'rb') as source:
        info = os.fstat(source.fileno())
        if (not stat.S_ISREG(info.st_mode)
                or (os.name == 'posix' and (info.st_uid != os.getuid() or info.st_mode & 0o077))):
            raise ValueError(f'Expected an owner-only token file (chmod 600 {TOKEN_PATH}).')
        try:
            # At most 256 token characters and a line ending. Never accept a truncated file.
            value = source.read(259)
            if len(value) > 258:
                raise ValueError
            return validated_token(value.decode('ascii'))
        except ValueError:
            raise ValueError('Invalid saved token. Run --save-token to replace it.') from None


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


class StopBatch(Exception):
    pass


def fetch(release_id, token, opener, pause=time.sleep):
    url = API + str(release_id)
    headers = {'User-Agent': 'RecordRoomCDReview/2.0 +https://nigol.ee/physical-media',
               'Accept': 'application/json', 'Authorization': 'Discogs token=' + token}
    req = urllib.request.Request(url, headers=headers, method='GET')
    for attempt in range(4):
        try:
            with opener.open(req, timeout=25) as response:
                raw = response.read()
                remaining = response.headers.get('X-Discogs-Ratelimit-Remaining')
            try:
                obj = json.loads(raw)
                serialized = json.dumps(obj, ensure_ascii=False, allow_nan=False)
            except (ValueError, UnicodeError):
                raise ValueError('Invalid response from Discogs.') from None
            if not isinstance(obj, dict) or type(obj.get('id')) is not int or obj['id'] != release_id:
                raise ValueError('Returned release ID did not match. Response discarded.')
            if token in serialized:
                raise StopBatch('Credential appeared in the response. Response discarded.')
            validate_release(obj)
            return obj, (61 if remaining == '0' else 1.15)
        except urllib.error.HTTPError as error:
            status = error.code
            retry = error.headers.get('Retry-After', '') if error.headers else ''
            error.close()
            if status in (401, 403):
                raise StopBatch(f'Discogs denied access (HTTP {status}). Check your token and access.')
            if status not in (429, 500, 502, 503, 504):
                raise ValueError('Discogs HTTP %d.' % status)
            delay = 61 if status == 429 else 2 ** (attempt + 1)
            if retry.isascii() and retry.isdigit():
                delay = max(1, int(retry))
            if delay > 180 or (status == 429 and attempt == 3):
                raise StopBatch('Discogs requested a longer pause. Retry the remaining IDs later.')
        except (OSError, http.client.HTTPException):
            delay = 2 ** (attempt + 1)
        if attempt < 3:
            print('Temporary error on %d. Retrying in %ds.' % (release_id, delay), file=sys.stderr)
            pause(delay)
    raise ValueError('Discogs unavailable after four attempts.')


def flags(obj):
    formats = obj.get('formats') or []
    names = {str(f.get('name', '')).strip().casefold() for f in formats}
    desc = [str(d).lower() for f in formats for d in (f.get('descriptions') or [])]
    notes = []
    if not names.intersection({'cd', 'vinyl'}):
        notes.append('check format')
    if names.intersection({'cdr', 'cd-r'}):
        notes.append('CD-R')
    if any('unofficial' in d or 'bootleg' in d for d in desc):
        notes.append('unofficial')
    if not obj.get('tracklist'):
        notes.append('no tracklist')
    if not any(x.get('type') == 'Barcode' for x in obj.get('identifiers') or []):
        notes.append('no barcode listed')
    if obj.get('status') not in (None, 'Accepted'):
        notes.append('check release status')
    return notes


def select(obj, fields):
    """Omit empty optional fields without normalising their values."""
    return {k: obj[k] for k in fields.split() if k in obj and obj[k] not in ('', None, [])}


def artists(obj):
    return [select(a, 'name anv join id role tracks') for a in obj.get('artists') or []]


def compact_track(track):
    result = select(track, 'position title duration')
    # One implicit default saves a repeated key/value pair on nearly every track.
    if track.get('type_', 'track') != 'track':
        result['type_'] = track['type_']
    if track.get('artists'):
        result['artists'] = artists(track)
    guests = [a.get('anv') or a['name'] for a in track.get('extraartists') or []
              if re.search(r'\bfeaturing\b', a.get('role') or '', re.I)]
    if guests:
        result['featuring'] = guests
    if track.get('sub_tracks'):
        result['sub_tracks'] = [compact_track(t) for t in track['sub_tracks']]
    return result


def count_tracks(entries):
    """Count Discogs track entries. Headings and index containers aren't tracks."""
    total = 0
    for entry in entries:
        if entry.get('type_', 'track') == 'track':
            total += 1
        if entry.get('sub_tracks'):
            total += count_tracks(entry['sub_tracks'])
    return total


def compact_release(obj):
    result = select(obj, 'id master_id status uri artists_sort title year released country '
                         'formats format_quantity genres styles notes')
    result['artists'] = artists(obj)
    for key in ('labels', 'series'):
        if obj.get(key):
            result[key] = [select(label, 'name catno id') for label in obj[key]]
    # Preserve all variants verbatim, including leading zeroes, descriptions and ordering.
    result['identifiers'] = obj.get('identifiers') or []
    result['manufacturing'] = [
        select(c, 'name entity_type_name catno id') for c in obj.get('companies') or []
        if c.get('entity_type_name') in MANUFACTURING
    ]
    images = [image for image in obj.get('images') or [] if image.get('uri')]
    primary = next((im['uri'] for im in images if im.get('type') == 'primary'), None)
    cover = primary or (images[0]['uri'] if images else obj.get('thumb'))
    if cover:
        result['cover'] = cover
        if not primary:
            result['cover_is_fallback'] = True
    result['tracklist'] = [compact_track(t) for t in obj.get('tracklist') or []]
    result['track_count'] = count_tracks(result['tracklist'])
    return result


def validate_release(obj):
    """Reject malformed records before adding them to a batch checkpoint."""
    if not isinstance(obj, dict) or not obj.get('title') or not isinstance(obj.get('formats'), list):
        raise ValueError('Incomplete release data.')
    try:
        compact_release(obj)
        flags(obj)
    except (AttributeError, KeyError, TypeError) as exc:
        raise ValueError('Invalid nested release data.') from exc


def copy_metadata(counts):
    """Counts refer to owned copies, independently of the discs in a pressing."""
    return {'copy_counts': counts, 'total_copies': sum(counts.values()),
            'unique_releases': len(counts)}


def compact_bytes(report):
    """Ordinary UTF-8 JSON with one line per release, plus batch status."""
    def encode(value):
        return json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(',', ':'))

    fields = ('source', 'requested_ids', 'copy_counts', 'total_copies', 'unique_releases',
              'review', 'errors', 'pending_ids', 'complete', 'updated_utc')
    meta = {k: report[k] for k in fields if k in report}
    header = encode({'schema': COMPACT_SCHEMA, **meta})
    rows = (encode({**compact_release(r), 'copies': report['copy_counts'][str(r['id'])]})
            for r in report['releases'])
    return (header[:-1] + ',"releases":[\n' + ',\n'.join(rows) + '\n]}\n').encode('utf-8')


def output_paths(folder, plain_raw):
    folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    stem = 'discogs-cds-' + dt.datetime.now().strftime('%Y%m%d-%H%M%S-%f')
    raw = folder / (stem + ('-raw.json' if plain_raw else '-raw.json.gz'))
    compact = folder / (stem + '-compact.json')
    # Reserve both names exclusively. Later checkpoints replace only our own files.
    raw.touch(mode=0o600, exist_ok=False)
    try:
        compact.touch(mode=0o600, exist_ok=False)
    except OSError:
        raw.unlink()
        raise
    print('Local archive:', raw, flush=True)
    print('Share for review:', compact, flush=True)
    return raw, compact


def atomic_write(path, data):
    tmp = tempfile.NamedTemporaryFile(dir=path.parent, delete=False)
    try:
        with tmp:
            tmp.write(data)
        os.replace(tmp.name, path)
    finally:
        Path(tmp.name).unlink(missing_ok=True)


def checkpoint(paths, report):
    # Write raw first. Even an interrupted compact export can be rebuilt offline.
    raw, compact = paths
    data = (json.dumps(report, ensure_ascii=False, allow_nan=False, indent=2) + '\n').encode('utf-8')
    if raw.suffix == '.gz':
        data = gzip.compress(data, compresslevel=1 if report['pending_ids'] else 6, mtime=0)
    atomic_write(raw, data)
    atomic_write(compact, compact_bytes(report))


def read_raw(path):
    opener = gzip.open if path.suffix == '.gz' else open
    try:
        with opener(path, 'rt', encoding='utf-8-sig') as source:
            report = json.load(source)
    except (EOFError, gzip.BadGzipFile, zlib.error, ValueError) as exc:
        raise ValueError(f'{path}: cannot read a complete JSON export.') from exc
    if not isinstance(report, dict) or report.get('schema') != RAW_SCHEMA:
        raise ValueError(f'{path}: expected an original Discogs export or raw archive.')
    keys = ('releases', 'requested_ids', 'review', 'errors', 'pending_ids')
    if not all(isinstance(report.get(k), list) for k in keys):
        raise ValueError(f'{path}: missing or invalid batch data.')
    try:
        ids = [r['id'] for r in report['releases']] + [e['id'] for e in report['errors']]
        ids += report['pending_ids']
        requested = report['requested_ids']
        complete = not (report['errors'] or report['pending_ids'])
        if (not all(type(i) is int and i > 0 for i in ids + requested)
                or len(set(ids)) != len(ids) or sorted(ids) != sorted(requested)
                or report.get('complete') is not complete):
            raise ValueError(f'{path}: inconsistent IDs or batch status.')
        if {'copy_counts', 'total_copies', 'unique_releases'} & report.keys():
            counts = report.get('copy_counts')
            if (not isinstance(counts, dict) or set(counts) != set(map(str, requested))
                    or not all(type(n) is int and n > 0 for n in counts.values())
                    or type(report.get('total_copies')) is not int
                    or report['total_copies'] != sum(counts.values())
                    or type(report.get('unique_releases')) is not int
                    or report['unique_releases'] != len(requested)):
                raise ValueError(f'{path}: inconsistent copy counts.')
        for release in report['releases']:
            validate_release(release)
    except (AttributeError, KeyError, TypeError) as exc:
        raise ValueError(f'{path}: invalid release data.') from exc
    return report


def rebuild(report, overrides):
    """Reapply current review rules without changing any Discogs response."""
    if 'copy_counts' in report:
        counts = report['copy_counts'].copy()
    else:
        print('Older export without copy counts. Assuming one per ID unless set by --copies.')
        counts = dict.fromkeys(map(str, report['requested_ids']), 1)
    seen = set()
    for pair in overrides:
        match = re.fullmatch(r'([1-9][0-9]{0,11})=([1-9][0-9]*)', pair)
        if not match:
            raise ValueError('Use --copies ID=COUNT with positive whole numbers.')
        key, value = match.groups()
        if key not in counts or key in seen:
            raise ValueError(f'ID {key} must occur in the archive and only once in --copies.')
        counts[key] = int(value)
        seen.add(key)
    review = [{'id': obj['id'], 'flags': notes}
              for obj in report['releases'] if (notes := flags(obj))]
    return {**report, **copy_metadata(counts), 'review': review}


def run(ids, token, paths, opener, pause=time.sleep):
    quantities = Counter(ids)
    ids = list(quantities)  # First-seen order, one lookup per distinct release ID.
    counts = {str(i): n for i, n in quantities.items()}
    report = {'schema': RAW_SCHEMA, 'source': 'Discogs',
              **copy_metadata(counts),
              'requested_ids': ids, 'releases': [], 'review': [], 'errors': [],
              'pending_ids': list(ids), 'complete': False}
    print(f'Copies: {report["total_copies"]} | Unique releases: {len(ids)}')
    checkpoint(paths, report)
    for n, release_id in enumerate(ids, 1):
        stop = False
        delay = 1.15
        try:
            obj, delay = fetch(release_id, token, opener, pause)
            notes = flags(obj)
            if notes:
                report['review'].append({'id': release_id, 'flags': notes})
            report['releases'].append(obj)
            media = ' + '.join(str(f.get('name') or '?') for f in obj['formats'])
            msg = str(obj['title']) + (f' ({media})' if media else '')
            if notes:
                msg += ' [' + ', '.join(notes) + ']'
        except (ValueError, StopBatch) as exc:
            msg = str(exc)
            report['errors'].append({'id': release_id, 'error': msg})
            stop = isinstance(exc, StopBatch)
        report['pending_ids'] = ids[n:]
        report['complete'] = not (report['errors'] or report['pending_ids'])
        report['updated_utc'] = dt.datetime.now(dt.timezone.utc).isoformat()
        checkpoint(paths, report)
        safe = ''.join(c for c in msg if c.isprintable())
        copies = f' x{quantities[release_id]}' if quantities[release_id] > 1 else ''
        print(f'[{n}/{len(ids)}] {release_id}{copies}  {safe}', flush=True)
        if stop:
            break
        if n < len(ids):
            pause(delay)
    missing = [e['id'] for e in report['errors']] + report['pending_ids']
    if missing:
        retry = (str(i) for i in missing for _ in range(quantities[i]))
        print('Missing IDs to retry (one per copy): ' + ' '.join(retry), file=sys.stderr)
    print(f'{len(report["releases"])} of {len(ids)} fetched. {len(report["review"])} flagged for review.')
    return 1 if missing else 0


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    inputs = parser.add_mutually_exclusive_group()
    inputs.add_argument('--file', type=Path, help='plain text file containing IDs or URLs')
    inputs.add_argument('--from-raw', type=Path, nargs='+', metavar='PATH',
                        help='create a fresh pair from each earlier raw export without using Discogs')
    inputs.add_argument('--save-token', action='store_true',
                        help='prompt privately and save the token in ~/.config/nigol.ee/discogs.token')
    inputs.add_argument('--forget-token', action='store_true', help='remove only the saved token')
    parser.add_argument('--copies', metavar='ID=COUNT', nargs='+',
                        help='set absolute copy counts when rebuilding a single raw export')
    parser.add_argument('--output-dir', type=Path, default=Path.home() / 'Downloads',
                        help='output directory (default: ~/Downloads)')
    parser.add_argument('--plain-raw', action='store_true',
                        help='write the local archive as uncompressed .json instead of .json.gz')
    parser.add_argument('links', nargs='*', help='release IDs or links')
    args = parser.parse_args(argv)
    if args.links and (args.file or args.from_raw or args.save_token or args.forget_token):
        parser.error('Choose one input method.')
    if args.copies and (not args.from_raw or len(args.from_raw) != 1):
        parser.error('--copies requires exactly one --from-raw archive.')
    if args.save_token:
        TOKEN_PATH.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        check_token_directory()
        print(f'Saving a local plaintext token in {TOKEN_PATH}.')
        token = prompt_token()
        atomic_write(TOKEN_PATH, (token + '\n').encode('ascii'))
        print('Token saved. DISCOGS_TOKEN takes precedence when set.')
        return 0
    if args.forget_token:
        if TOKEN_PATH.parent.exists():
            check_token_directory()
            TOKEN_PATH.unlink(missing_ok=True)
        print('No saved token remains. DISCOGS_TOKEN is unchanged.')
        return 0
    folder = args.output_dir.expanduser()
    if args.from_raw:
        incomplete = False
        for path in args.from_raw:
            report = rebuild(read_raw(path.expanduser()), args.copies or [])
            print(f'Offline: {path}')
            print(f'Copies: {report["total_copies"]} | Unique releases: {report["unique_releases"]} '
                  f'| Flagged: {len(report["review"])}')
            checkpoint(output_paths(folder, args.plain_raw), report)
            if not report['complete']:
                print('Source batch is incomplete. Check errors and pending_ids.', file=sys.stderr)
                incomplete = True
        return int(incomplete)
    if args.file:
        ids = parse_ids([args.file.expanduser().read_text(encoding='utf-8-sig')])
    elif args.links:
        ids = parse_ids(args.links)
    elif not sys.stdin.isatty():
        ids = parse_ids([sys.stdin.read()])
    else:
        print('Paste release links or IDs. Finish with a blank line.')
        lines = []
        while True:
            try:
                line = input().strip()
            except EOFError:
                break
            if not line:
                break
            lines.append(line)
        ids = parse_ids(lines)
    token = load_token()
    paths = output_paths(folder, args.plain_raw)
    return run(ids, token, paths, urllib.request.build_opener(NoRedirect()))


def cli():
    os.umask(0o077)
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        sys.exit('Stopped. Saved releases remain in the local archive. Rebuild with --from-raw.')
    except EOFError:
        sys.exit('Input ended early. Check the source file or token prompt.')
    except (ValueError, OSError) as exc:
        sys.exit(str(exc))


if __name__ == '__main__':
    cli()
