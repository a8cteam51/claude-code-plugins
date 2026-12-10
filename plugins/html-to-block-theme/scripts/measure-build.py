#!/usr/bin/env python3
"""Measure a finished build, so that two builds can be put side by side.

    measure-build.py --site-path <site> [--content-dir <dir>] [--out <file>]
    measure-build.py --theme-dir <dir> [--content-dir <dir>] [--design-dir <dir>] [--out <file>]
    measure-build.py --compare <file> <file> [<file> ...]

With --site-path it measures the build of a run: the theme, the design and the WordPress
version come from <site>/.h2bt/run.json, the page content from <site>/.h2bt/pages, the views
from the builders' results, and the numbers go to <site>/.h2bt/measure.json. With --theme-dir
it measures any block theme, one the plugin did not build included, and prints the numbers.

What is counted, and nothing is judged:

  design   the design's own stylesheets: lines and declarations
  css      the theme's custom CSS: the audit's line count, the built front-end files' bytes and
           declarations, how many of those are a registered block style's (rung 2 of the
           ladder) and how many are not (rung 4), how many of the design's declarations are in
           the theme unchanged, and the share of all style declarations that theme.json holds
  blocks   the blocks in the theme's files and the page content: how many, the types beyond
           core, the values set as block attributes (rung 1) and how many of them are tokens
  php      what stands in for a custom block (rung 3): filters on a block's output and Block
           Bindings sources
  audit    every counter of the standards audit's last line
  views    each view's status, what its builder saw in the editor, its drift and its minutes
  time     the run from start to finish, when run.json recorded it
  kosh     whether its tests ran, and its findings by what the run did with each

--compare prints the numbers of two or more measures in one table. Each file is a
measure.json, or a build record's build.json, whose measure it reads and whose plugin
version says what built the theme. A measure alone names only the version that measured it.

Last line: H2BT_MEASURE_OK out=<file or -> ...  |  H2BT_MEASURE_FAIL reason=<why>  (exit 1)
"""
import argparse
import datetime
import glob
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
COMMENT = re.compile(r'/\*.*?\*/', re.S)
DELIMITER = re.compile(r'<!--\s+wp:([a-z][a-z0-9-]*(?:/[a-z][a-z0-9-]*)?)(?:\s+(\{.*?\}))?\s+/?-->', re.S)
TOKEN = re.compile(r'var:preset\||var\(\s*--wp--')
NAMED_PRESETS = ('textColor', 'backgroundColor', 'gradient', 'borderColor', 'fontSize', 'fontFamily')
# What a block's className holds that is not a hook of the theme's own.
CORE_CLASS = re.compile(r'^(?:is-style-|wp-|has-|align|screen-reader-text$|is-layout-|is-vertically-|is-content-justification-|is-nowrap$|is-position-)')
# What a builder's hand-back says its view showed in the editor canvas.
EDITOR = ('as the front end', 'drift recorded', 'not opened')
DECISIONS = ('fix', 'design', 'content', "not the theme's", 'local', 'not so', 'needs the user')


def fail(reason):
    print('H2BT_MEASURE_FAIL reason=%s' % reason)
    sys.exit(1)


def read(path):
    with open(path, encoding='utf-8', errors='replace') as handle:
        return handle.read()


def read_json(path):
    try:
        data = json.loads(read(path))
    except (OSError, ValueError):
        return None
    return data if isinstance(data, dict) else None


def css_declarations(sheet):
    """Yield (at-rules, selector, property, value) for each declaration of a style rule."""
    stack, piece, quote, depth = [], [], '', 0
    for char in COMMENT.sub('', sheet):
        if quote:
            piece.append(char)
            quote = '' if char == quote else quote
        elif char in '"\'':
            piece.append(char)
            quote = char
        elif char == '{' and not depth:
            prelude = ' '.join(''.join(piece).split())
            stack.append(('at' if prelude.startswith('@') else 'rule', prelude))
            piece = []
        elif char in ';}' and not depth:
            text = ''.join(piece).strip()
            piece = []
            if ':' in text and stack and stack[-1][0] == 'rule':
                prop, value = text.split(':', 1)
                yield (tuple(prelude for kind, prelude in stack if kind == 'at'), ' '.join(prelude for kind, prelude in stack if kind == 'rule'),
                       prop.strip().lower(), ' '.join(value.split()))
            if char == '}' and stack:
                stack.pop()
        else:
            depth += {'(': 1, ')': -1}.get(char, 0)
            depth = max(depth, 0)
            piece.append(char)


def selectors(selector):
    parts, depth, begin = [], 0, 0
    for index, char in enumerate(selector):
        depth += {'(': 1, '[': 1, ')': -1, ']': -1}.get(char, 0)
        if char == ',' and depth == 0:
            parts.append(selector[begin:index])
            begin = index + 1
    return [' '.join(part.split()) for part in parts + [selector[begin:]]]


def css_lines(sheet):
    sheet = re.sub(r'^\s*//.*$', '', COMMENT.sub('', sheet), flags=re.M)
    return sum(1 for line in sheet.split('\n') if line.strip())


def stylesheet(paths):
    """What a set of stylesheets holds: bytes, lines, declarations, and each declaration with where it applies."""
    found = {'files': len(paths), 'bytes': 0, 'lines': 0, 'declarations': 0, 'in_block_styles': 0, 'token_references': 0, 'own_properties': set(), 'block_styles': set(), 'pairs': set()}
    for path in paths:
        try:
            sheet = read(path)
        except OSError:
            continue
        found['bytes'] += len(sheet.encode('utf-8'))
        found['lines'] += css_lines(sheet)
        for at_rules, selector, prop, value in css_declarations(sheet):
            if prop.startswith('--'):
                if not prop.startswith('--wp--'):
                    found['own_properties'].add(prop)
                continue
            found['declarations'] += 1
            found['in_block_styles'] += 1 if '.is-style-' in selector else 0
            found['block_styles'].update(re.findall(r'\.is-style-([\w-]+)', selector))
            found['token_references'] += len(re.findall(r'var\(\s*--wp--', value))
            for part in selectors(selector):
                found['pairs'].add((at_rules, part, prop + ':' + value))
    return found


def leaves(node):
    """How many values a theme.json style object holds. A css string counts by its declarations."""
    if isinstance(node, dict):
        return sum(len([part for part in value.split(';') if ':' in part]) if key == 'css' and isinstance(value, str) else leaves(value) for key, value in node.items())
    if isinstance(node, list):
        return sum(leaves(value) for value in node)
    return 1


def style_values(node):
    if isinstance(node, dict):
        for key, value in node.items():
            if key != 'css':
                yield from style_values(value)
    elif isinstance(node, (str, int, float)) and not isinstance(node, bool):
        yield str(node)


def markup_files(theme_dir, content_dir):
    for folder, endings in (('templates', ('.html',)), ('parts', ('.html',)), ('patterns', ('.php', '.html'))):
        for path in sorted(glob.glob(os.path.join(theme_dir, folder, '**', '*'), recursive=True)):
            if path.endswith(endings):
                yield path, True
    for path in sorted(glob.glob(os.path.join(content_dir, '**', '*.html'), recursive=True)) if content_dir else []:
        yield path, False


def blocks_of(theme_dir, content_dir):
    found = {'theme': 0, 'content': 0, 'beyond_core': set(), 'html': 0, 'groups': 0, 'groups_named': 0, 'custom_classes': 0, 'attribute_values': 0, 'attribute_tokens': 0}
    for path, in_theme in markup_files(theme_dir, content_dir):
        try:
            text = read(path)
        except OSError:
            continue
        for match in DELIMITER.finditer(text):
            name = match.group(1)
            found['theme' if in_theme else 'content'] += 1
            if '/' in name and not name.startswith('core/'):
                found['beyond_core'].add(name)
            name = name[5:] if name.startswith('core/') else name
            try:
                attrs = json.loads(match.group(2)) if match.group(2) else {}
            except ValueError:
                attrs = {}
            attrs = attrs if isinstance(attrs, dict) else {}
            found['html'] += 1 if name == 'html' else 0
            if name == 'group':
                found['groups'] += 1
                metadata = attrs.get('metadata')
                found['groups_named'] += 1 if isinstance(metadata, dict) and str(metadata.get('name') or '').strip() else 0
            class_name = attrs.get('className') if isinstance(attrs.get('className'), str) else ''
            found['custom_classes'] += sum(1 for token in class_name.split() if not CORE_CLASS.match(token))
            named = sum(1 for key in NAMED_PRESETS if isinstance(attrs.get(key), str) and attrs[key])
            values = list(style_values(attrs.get('style')))
            found['attribute_values'] += named + len(values)
            found['attribute_tokens'] += named + sum(1 for value in values if TOKEN.search(value))
    found['beyond_core'] = sorted(found['beyond_core'])
    return found


def audit_of(theme_dir, content_dir):
    command = ['bash', os.path.join(HERE, 'standards-audit.sh'), '--theme-dir', theme_dir] + (['--content-dir', content_dir] if content_dir else [])
    try:
        done = subprocess.run(command, capture_output=True, text=True)
    except OSError:
        return {'result': 'not run'}
    last = ([line for line in done.stdout.split('\n') if line.startswith('H2BT_AUDIT_')] or [''])[-1].split()
    if not last:
        return {'result': 'not run'}
    found = {'result': 'ok' if last[0] == 'H2BT_AUDIT_OK' else 'fail'}
    for pair in last[1:]:
        key, _, value = pair.partition('=')
        found[key] = int(value) if value.isdigit() else value
    return found


def minutes_between(start, end):
    try:
        seconds = (datetime.datetime.fromisoformat(str(end).replace('Z', '+00:00')) - datetime.datetime.fromisoformat(str(start).replace('Z', '+00:00'))).total_seconds()
    except (TypeError, ValueError):
        return None
    return round(seconds / 60) if seconds >= 0 else None


def views_of(records, timings):
    views = []
    timed = timings.get('views') if isinstance(timings.get('views'), dict) else {}
    for path in sorted(glob.glob(os.path.join(records, 'results', '*.json'))):
        name = os.path.splitext(os.path.basename(path))[0]
        result = read_json(path) or {}
        checks = result.get('checks') if isinstance(result.get('checks'), dict) else {}
        editor = str(checks.get('editor_canvas') or '')
        editor = next((known for known in EDITOR if editor.lower().startswith(known)), 'not recorded')
        view = {'name': name, 'status': str(result.get('status', 'unreadable')), 'editor': editor,
                'drift': len(result.get('drift')) if isinstance(result.get('drift'), list) else 0,
                'custom_css': len(result.get('custom_css')) if isinstance(result.get('custom_css'), list) else 0}
        clock = timed.get(name) if isinstance(timed.get(name), dict) else {}
        spent = minutes_between(clock.get('started'), clock.get('finished'))
        if spent is not None:
            view['minutes'] = spent
        views.append(view)
    return views


def kosh_of(records, run):
    kosh = run.get('kosh') if isinstance(run.get('kosh'), dict) else {}
    found = {'status': kosh.get('status', '')}
    try:
        rows = [line for line in read(os.path.join(records, 'kosh-findings.md')).split('\n') if line.startswith('|')]
    except OSError:
        return found
    done = {}
    for row in rows[2:]:
        cells = [cell.strip() for cell in row.strip().strip('|').split('|')]
        what = cells[4].lstrip('*`').lower() if len(cells) > 4 else ''
        decision = next((known for known in DECISIONS if what.startswith(known)), 'other')
        done[decision] = done.get(decision, 0) + 1
    found['findings'] = sum(done.values())
    found['by_what_was_done'] = done
    return found


def measure(theme_dir, content_dir, design_dir, records, run):
    theme_dir = os.path.abspath(theme_dir)
    theme_json = read_json(os.path.join(theme_dir, 'theme.json')) or {}
    layout = 'template' if os.path.isfile(os.path.join(theme_dir, 'assets', 'sass', 'style.scss')) and os.path.isdir(os.path.join(theme_dir, 'includes')) else 'standalone'
    front = [os.path.join(theme_dir, 'style.css')] + sorted(
        path for path in glob.glob(os.path.join(theme_dir, 'assets', '**', '*.css'), recursive=True)
        if not path.endswith(('-rtl.css', '.min.css')) and 'editor' not in os.path.basename(path) and os.sep + 'src' + os.sep not in path)
    front = [path for path in front if os.path.isfile(path)]
    theme_css = stylesheet(front)
    audit = audit_of(theme_dir, content_dir)
    held = leaves(theme_json.get('styles') or {})
    settings = theme_json.get('settings') if isinstance(theme_json.get('settings'), dict) else {}
    styles = theme_json.get('styles') if isinstance(theme_json.get('styles'), dict) else {}

    def presets(group, name):
        node = settings.get(group, {}).get(name) if isinstance(settings.get(group), dict) else None
        node = node.get('theme') if isinstance(node, dict) else node
        return len(node) if isinstance(node, list) else 0

    php = '\n'.join(read(path) for path in sorted(glob.glob(os.path.join(theme_dir, '**', '*.php'), recursive=True))
                    if os.sep + 'node_modules' + os.sep not in path and os.sep + 'vendor' + os.sep not in path)
    out = {
        'format': 1,
        'written': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
        'measured_with': (read_json(os.path.join(HERE, '..', '.claude-plugin', 'plugin.json')) or {}).get('version', ''),
        'theme': os.path.basename(theme_dir),
        'layout': layout,
    }
    site = run.get('site') if isinstance(run.get('site'), dict) else {}
    if site.get('wordpress'):
        out['wordpress'] = site['wordpress']
    css = {
        'lines': audit.get('css_lines'),
        'files': theme_css['files'],
        'bytes': theme_css['bytes'],
        'declarations': theme_css['declarations'],
        'block_styles': len(theme_css['block_styles']),
        'in_block_styles': theme_css['in_block_styles'],
        'other': theme_css['declarations'] - theme_css['in_block_styles'],
        'token_references': theme_css['token_references'],
        'own_properties': len(theme_css['own_properties']),
        'theme_json_declarations': held,
        'share_in_theme_json': round(held / (held + theme_css['declarations']), 3) if held + theme_css['declarations'] else None,
    }
    if design_dir and os.path.isdir(design_dir):
        design = stylesheet(sorted(glob.glob(os.path.join(design_dir, '**', '*.css'), recursive=True)))
        out['design'] = {'stylesheets': design['files'], 'css_lines': design['lines'], 'declarations': design['declarations']}
        css['carried_over'] = round(len(design['pairs'] & theme_css['pairs']) / len(design['pairs']), 3) if design['pairs'] else None
    out['css'] = css
    out['theme_json'] = {'colours': presets('color', 'palette'), 'font_sizes': presets('typography', 'fontSizes'), 'spacing_sizes': presets('spacing', 'spacingSizes'),
                         'blocks_styled': len(styles.get('blocks') or {}), 'elements_styled': len(styles.get('elements') or {})}
    out['blocks'] = blocks_of(theme_dir, content_dir)
    out['php'] = {'block_output_filters': audit.get('filter_review'), 'bindings_sources': len(re.findall(r'\bregister_block_bindings_source\s*\(', php))}
    out['audit'] = audit
    if records:
        timings = run.get('timings') if isinstance(run.get('timings'), dict) else {}
        views = views_of(records, timings)
        out['views'] = views
        out['editor'] = dict({known.replace(' ', '_'): sum(1 for view in views if view['editor'] == known) for known in EDITOR}, of=len(views))
        spent = minutes_between(timings.get('started'), timings.get('finished'))
        if spent is not None:
            out['time'] = {'minutes': spent, 'in_builders': sum(view.get('minutes', 0) for view in views)}
        out['kosh'] = kosh_of(records, run)
    return out


ROWS = (
    ('Built with', ('built_with',)), ('Measured with', ('measured_with',)), ('WordPress', ('wordpress',)), ('Layout', ('layout',)),
    ('Design: lines of CSS', ('design', 'css_lines')), ('Design: declarations', ('design', 'declarations')),
    ('Theme: lines of custom CSS', ('css', 'lines')), ('Theme: bytes of front-end CSS', ('css', 'bytes')), ('Theme: declarations', ('css', 'declarations')),
    ('Rung 1: values set as block attributes', ('blocks', 'attribute_values')), ('… of which tokens', ('blocks', 'attribute_tokens')),
    ('… fixed colours, sizes and spacing, by block', ('audit', 'value_review')),
    ('Rung 2: declarations in registered block styles', ('css', 'in_block_styles')), ('… block styles those are', ('css', 'block_styles')),
    ('Rung 3: block types beyond core', ('blocks', 'beyond_core')), ('… filters on a block\'s output', ('php', 'block_output_filters')), ('… Block Bindings sources', ('php', 'bindings_sources')),
    ('Rung 4: other declarations', ('css', 'other')),
    ('Design declarations in the theme unchanged', ('css', 'carried_over')), ('Share of style declarations in theme.json', ('css', 'share_in_theme_json')),
    ('Token references in CSS', ('css', 'token_references')), ('Custom properties of the theme\'s own', ('css', 'own_properties')),
    ('theme.json: colours / font sizes / spacing sizes', ('theme_json', ('colours', 'font_sizes', 'spacing_sizes'))), ('theme.json: blocks styled', ('theme_json', 'blocks_styled')),
    ('Blocks: theme / content', ('blocks', ('theme', 'content'))), ('Groups named', ('blocks', ('groups_named', 'groups'))),
    ('Classes that are not core\'s', ('blocks', 'custom_classes')), ('Custom HTML blocks', ('blocks', 'html')),
    ('Text in templates and parts', ('audit', 'text_review')), ('Audit', ('audit', 'result')),
    ('Views', ('editor', 'of')), ('Editor: as the front end / drift recorded / not opened', ('editor', ('as_the_front_end', 'drift_recorded', 'not_opened'))),
    ('Minutes, start to finish', ('time', 'minutes')), ('Minutes in builders', ('time', 'in_builders')),
    ('Kosh', ('kosh', 'status')), ('Kosh findings', ('kosh', 'findings')), ('… that were the build\'s to fix', ('kosh', 'by_what_was_done', 'fix')),
)


def shown(data, path):
    for index, key in enumerate(path):
        if isinstance(key, tuple):
            return ' / '.join(shown(data, (part,)) for part in key)
        data = data.get(key) if isinstance(data, dict) else None
    if data is None or data == '':
        return '—'
    if isinstance(data, list):
        return '%d%s' % (len(data), ' (%s%s)' % (', '.join(str(item) for item in data[:4]), ', …' if len(data) > 4 else '') if data else '')
    if isinstance(data, float):
        return '%.1f%%' % (data * 100)
    return str(data)


def table(measures, names):
    lines = ['| | ' + ' | '.join(names) + ' |', '|---|' + '---|' * len(names)]
    for label, path in ROWS:
        cells = [shown(found, path) for found in measures]
        if any(cell.strip('—/ ') for cell in cells):
            lines.append('| %s | %s |' % (label, ' | '.join(cells)))
    return '\n'.join(lines)


def main():
    parser = argparse.ArgumentParser(description='Measure a finished build, or put measures side by side.')
    parser.add_argument('--site-path')
    parser.add_argument('--theme-dir')
    parser.add_argument('--content-dir')
    parser.add_argument('--design-dir')
    parser.add_argument('--out')
    parser.add_argument('--compare', nargs='+')
    args = parser.parse_args()

    if args.compare:
        if len(args.compare) < 2:
            fail('compare-needs-two-files')
        measures, names = [], []
        for path in args.compare:
            record = read_json(path)
            data = record.get('measure') if record and isinstance(record.get('measure'), dict) else record
            if not data or 'css' not in data:
                fail('not-a-measure:%s' % os.path.basename(path))
            # A build record says which version built the theme. A measure alone says only which version measured it.
            if record is not data and record.get('plugin_version'):
                data = dict(data, built_with=record['plugin_version'])
            measures.append(data)
            names.append(' '.join(part for part in (str(data.get('theme', '')), str(data.get('built_with', ''))) if part))
        if len(set(names)) < len(names):
            names = [os.path.basename(os.path.dirname(os.path.abspath(path))) + '/' + os.path.basename(path) for path in args.compare]
        print(table(measures, names))
        print('H2BT_MEASURE_OK compared=%d' % len(measures))
        return

    records, run = '', {}
    theme_dir, content_dir, design_dir = args.theme_dir, args.content_dir, args.design_dir
    if args.site_path:
        records = os.path.join(os.path.abspath(args.site_path), '.h2bt')
        run = read_json(os.path.join(records, 'run.json'))
        if run is None:
            fail('no-run-json')
        theme = run.get('theme') if isinstance(run.get('theme'), dict) else {}
        theme_dir = theme_dir or theme.get('dir')
        design_dir = design_dir or run.get('design_dir')
        pages = os.path.join(records, 'pages')
        content_dir = content_dir or (pages if os.path.isdir(pages) else None)
    if not theme_dir:
        fail('site-path-or-theme-dir-required')
    if not os.path.isfile(os.path.join(theme_dir, 'theme.json')) and not os.path.isfile(os.path.join(theme_dir, 'style.css')):
        fail('not-a-theme')
    if content_dir and not os.path.isdir(content_dir):
        fail('content-dir-not-found')

    found = measure(theme_dir, content_dir, design_dir, records, run)
    out = args.out or (os.path.join(records, 'measure.json') if records else '')
    if out:
        with open(out, 'w', encoding='utf-8') as handle:
            json.dump(found, handle, indent=2)
            handle.write('\n')
    print(table([found], [found['theme']]))
    print('H2BT_MEASURE_OK out=%s audit=%s css_lines=%s declarations=%s views=%s' % (
        out or '-', found['audit'].get('result'), found['css'].get('lines'), found['css']['declarations'], len(found.get('views', []))))


if __name__ == '__main__':
    main()
