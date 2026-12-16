#!/usr/bin/env python3
"""Group the HTML files of a design directory before they are analysed.

    group-designs.py --dir <design-dir> [--out <groups.json>] [--exclude <folder>]...

Analysing every file on its own reads the same stylesheets once per file and gives twenty
analyses to twenty posts of one template. This script reads only what tells files apart:

  name         a name for each file's report, unique in the set and made from its path, so
               that a/index.html and b/index.html do not write the same report
  stylesheets  every stylesheet file the set links, with how many files use it. The design's
               tokens are read from these once, not once per file.
  inline_styles  the CSS that pages carry in <style> blocks, by content, with the files that
               hold each. A design that links no stylesheet keeps its tokens here.
  css_set      the stylesheets one file links, by content
  template     files with the same body classes and the same landmark structure are taken
               to be one template. One of them is the representative: of the files with
               the commonest section structure, the one whose main region holds the most
               components.
  components   what a file's main region holds, at any depth: every element that carries
               a class, by tag and classes, and every list, table, figure, form, quotation,
               image, embed and control that carries none. Two pages can share their
               landmarks and their top sections and hold different things further down: a
               gallery in one, a list of services in another.
  role         representative; same (its sections, its stylesheets and the CSS in its
               <style> blocks match the representative's, and its main region holds no
               component the representative's lacks: it needs no analysis of its own);
               differs, with differs_by naming which of sections, stylesheets,
               inline_styles and components do not; or state.
  adds         on a file that differs by components, and on a state file: the components
               it holds that the file it is compared with does not.
  state        a file named <view>--<state>.html beside <view>.html shows a second state
               of that view. It is never a representative and takes no part in the
               grouping: its role is state, of names its view, and adds is measured
               against that view. A state of a state is a state of the same view.

The groups are a proposal, made from markup alone. What sits inside a post-content
container is content and is not compared. The orchestrator decides what to merge.

Directories whose name starts with _h2bt or a dot are skipped: a mirror keeps its reading
aids and script-free copies there. --exclude skips a folder more, named by its path in the
design directory (src, or design/parts): a design whose pages are assembled by a build
script keeps its fragments in one, and a fragment is not a view.

A mirrored page that its scripts draw is read as the browser drew it, from its script-free copy,
once that was saved (mirror-site.py --rendered); rendered in its entry says so. Its own HTML would
show a template, or nothing.

Last line: H2BT_GROUPS files=<n> stylesheets=<n> inline_styles=<n> templates=<n> analyse=<n> states=<n> out=<path|->
analyse is the number of files that are a representative or differ: the analyses the set
needs. A state file is not counted.
"""
import argparse
import collections
import hashlib
import html.parser
import json
import os
import re
import sys
import urllib.parse

LANDMARKS = {'header', 'nav', 'main', 'footer', 'section', 'article', 'aside', 'form'}
VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr'}
# Where a page's own content starts: what is inside differs from page to page of one template.
CONTENT_CONTAINER = re.compile(r'(^|[-_])(entry|post|page|the)[-_]content($|[-_])|wp-block-post-content')
# Classes that name one page, not a kind of page.
PAGE_SPECIFIC = re.compile(r'\d|^(logged-in|admin-bar|customize-support|no-js|js)$')
# Elements that are a component of a page even with no class on them. Paragraphs, headings,
# links and inline text are prose: twenty posts of one template differ in those alone.
STRUCTURAL = {
    'ul', 'ol', 'dl', 'table', 'figure', 'form', 'blockquote', 'details', 'pre', 'hr', 'img', 'picture',
    'video', 'audio', 'iframe', 'svg', 'canvas', 'button', 'input', 'select', 'textarea',
}
NOT_DRAWN = {'script', 'style', 'link', 'meta', 'noscript', 'template'}
# How many wrappers around a page's sections are passed over, at most.
WRAPPERS = 6
# How many of a file's added components the groups name; the count is always whole.
ADDS_SHOWN = 20


def digest(text):
    return hashlib.sha1(text.encode('utf-8', 'replace')).hexdigest()[:8]


def stable(classes, limit=None):
    kept = [name for name in classes if not PAGE_SPECIFIC.search(name)]
    return kept[:limit] if limit else kept


class Reader(html.parser.HTMLParser):
    """Collects stylesheets, scripts, body classes, landmarks, and the sections and components of main."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stylesheets, self.scripts, self.body_classes = [], [], []
        self.inline_css = []
        self.landmarks = []
        self.main_sections, self.body_sections = [], []
        self.main_components, self.body_components = set(), set()
        self.stack = []
        self.in_style = False
        self.main_depth = self.body_depth = self.content_depth = None
        self.main_open = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        classes = (attrs.get('class') or '').split()
        if tag == 'link' and 'stylesheet' in (attrs.get('rel') or '').lower().split() and attrs.get('href'):
            self.stylesheets.append(attrs['href'])
        elif tag == 'script' and attrs.get('src'):
            self.scripts.append(attrs['src'])
        elif tag == 'style':
            self.in_style = True
        elif tag == 'body':
            self.body_classes = classes

        depth = len(self.stack)
        inside_content = self.content_depth is not None
        if not inside_content:
            if tag in LANDMARKS and depth <= 6:
                self.landmarks.append('%s.%s' % (tag, '.'.join(stable(classes, 2))))
            # The sections of a page: the first two levels inside main, or inside body when
            # the page has no main element. A script often draws a page inside several wrappers,
            # so body's are kept deeper, and sections_of_body() passes over those.
            for container, found, open_, levels in ((self.main_depth, self.main_sections, self.main_open, 2), (self.body_depth, self.body_sections, True, WRAPPERS + 2)):
                if container is not None and open_ and 0 < depth - container <= levels:
                    found.append((depth - container, tag, '.'.join(stable(classes, 3))))
            named = sorted(stable(classes))
            component = '%s.%s' % (tag, '.'.join(named)) if named else tag if tag in STRUCTURAL else None
            if component:
                if self.main_depth is not None and self.main_open and depth > self.main_depth:
                    self.main_components.add(component)
                if self.body_depth is not None and depth > self.body_depth:
                    self.body_components.add(component)
        if tag in VOID:
            return
        if tag == 'main' and self.main_depth is None:
            self.main_depth, self.main_open = depth, True
        elif tag == 'body' and self.body_depth is None:
            self.body_depth = depth
        opens_content = not inside_content and any(CONTENT_CONTAINER.search(name) for name in classes)
        if opens_content:
            self.content_depth = depth
        self.stack.append(tag)

    def sections(self):
        """The elements of the first two levels, below any wrappers in body that hold one wrapper and nothing else."""
        top, found = 0, self.main_sections
        if self.main_depth is None:
            found = self.body_sections
            levels = collections.Counter(level for level, tag, _ in found if tag not in NOT_DRAWN)
            while top < WRAPPERS and levels[top + 1] == 1 and levels[top + 2] == 1 and levels[top + 3]:
                top += 1
        return ['%d:%s.%s' % (level - top, tag, classes) for level, tag, classes in found if top < level <= top + 2]

    def handle_endtag(self, tag):
        if tag == 'style':
            self.in_style = False
        if tag in VOID or tag not in self.stack:
            return
        while self.stack:
            closed = self.stack.pop()
            depth = len(self.stack)
            if self.content_depth is not None and depth == self.content_depth:
                self.content_depth = None
            if closed == 'main' and depth == self.main_depth:
                self.main_open = False
            if closed == tag:
                break

    def handle_data(self, data):
        if self.in_style:
            self.inline_css.append(data)


def local_path(href, file_dir, root):
    """The file a link points at inside the design directory, or None for another host."""
    parts = urllib.parse.urlsplit(href)
    if parts.scheme or parts.netloc or href.startswith('//'):
        return None
    path = urllib.parse.unquote(parts.path)
    if not path:
        return None
    target = os.path.join(root, path.lstrip('/')) if path.startswith('/') else os.path.join(file_dir, path)
    return os.path.normpath(target)


def report_name(relative, taken):
    """about/index.html -> about, a/b.html -> a--b; the full path when that is already taken."""
    # Letters, digits, hyphens and underscores, starting with a letter or digit: a name is also
    # a file name, a sink name and an argument of wait-for-result.sh.
    def clean(text):
        return re.sub(r'[^A-Za-z0-9_-]+', '-', text.replace('/', '--')).strip('-_') or 'index'

    stem = re.sub(r'\.html?$', '', relative, flags=re.I)
    full = clean(stem)
    short = clean(stem[:-len('/index')] if stem.lower().endswith('/index') else stem)
    for candidate in (short, full):
        if candidate not in taken:
            return candidate
    number = 2
    while '%s-%d' % (full, number) in taken:
        number += 1
    return '%s-%d' % (full, number)


def state_parent(relative, known):
    """The view a state file shows a state of: single--no-comments.html -> single.html, when that file is in the set."""
    folder, _, name = relative.rpartition('/')
    stem, dot, extension = name.rpartition('.')
    cut = stem.rfind('--')
    while cut > 0:
        parent = (folder + '/' if folder else '') + stem[:cut] + dot + extension
        if parent in known:
            return parent
        cut = stem.rfind('--', 0, cut)
    return None


def main():
    parser = argparse.ArgumentParser(description='Group the HTML files of a design directory before analysis.')
    parser.add_argument('--dir', required=True)
    parser.add_argument('--out')
    parser.add_argument('--exclude', action='append', default=[], help='a folder to skip, by its path in the design directory; repeatable')
    args = parser.parse_args()

    root = os.path.realpath(args.dir)
    if not os.path.isdir(root):
        sys.exit('Directory not found: %s' % args.dir)

    excluded = {os.path.normpath(os.path.join(root, folder.strip('/'))) for folder in args.exclude}
    for folder in sorted(excluded):
        if not os.path.isdir(folder):
            sys.exit('--exclude names no folder in the design directory: %s' % os.path.relpath(folder, root))
    paths = []
    for folder, folders, names in os.walk(root):
        folders[:] = sorted(
            name for name in folders
            if not name.startswith(('_h2bt', '.')) and name != 'node_modules' and os.path.join(folder, name) not in excluded
        )
        for name in sorted(names):
            if name.lower().endswith(('.html', '.htm')):
                paths.append(os.path.join(folder, name))
    if not paths:
        sys.exit('No .html file under %s' % root)

    content_hashes = {}

    def content_hash(path):
        if path not in content_hashes:
            try:
                with open(path, 'rb') as handle:
                    content_hashes[path] = hashlib.sha1(handle.read()).hexdigest()[:8]
            except OSError:
                content_hashes[path] = 'missing'
        return content_hashes[path]

    files, taken = [], set()
    css_sets = collections.OrderedDict()
    stylesheets = collections.OrderedDict()
    inline_styles = collections.OrderedDict()
    for path in paths:
        relative = os.path.relpath(path, root).replace(os.sep, '/')
        rendered = os.path.isfile(os.path.join(root, '_h2bt-rendered', relative))
        reader, own = Reader(), Reader()
        try:
            with open(path, encoding='utf-8', errors='replace') as handle:
                own.feed(handle.read())
            if rendered:
                with open(os.path.join(root, '_h2bt-noscript', relative), encoding='utf-8', errors='replace') as handle:
                    reader.feed(handle.read())
            else:
                reader = own
        except OSError as error:
            sys.exit('Cannot read %s: %s' % (relative, error))

        sheets, outside = [], []
        for href in reader.stylesheets:
            target = local_path(href, os.path.dirname(path), root)
            if target is None:
                outside.append(href)
            else:
                sheets.append(os.path.relpath(target, root).replace(os.sep, '/'))
        key = sorted('%s@%s' % (sheet, content_hash(os.path.join(root, sheet))) for sheet in sheets) + sorted(outside)
        css_set = digest('\n'.join(key))
        css_sets.setdefault(css_set, {'stylesheets': sheets, 'other_hosts': outside, 'files': 0})['files'] += 1
        for sheet in dict.fromkeys(sheets):
            full = os.path.join(root, sheet)
            entry = stylesheets.setdefault(sheet, {'bytes': os.path.getsize(full) if os.path.isfile(full) else None, 'used_by': 0})
            entry['used_by'] += 1

        inline = ''.join(reader.inline_css)
        inline_key = digest(inline) if inline.strip() else None
        if inline_key:
            inline_styles.setdefault(inline_key, {'bytes': len(inline), 'files': []})['files'].append(relative)

        body = stable(reader.body_classes)
        sections = reader.sections()
        components = reader.main_components if reader.main_depth is not None else reader.body_components
        name = report_name(relative, taken)
        taken.add(name)
        files.append({
            'path': relative,
            'name': name,
            'css_set': css_set,
            'inline_css': inline_key,
            'scripts': len(own.scripts),
            **({'rendered': True} if rendered else {}),
            'body_classes': body,
            'template': 't-' + digest('\n'.join([' '.join(sorted(body)), '|'.join(reader.landmarks)])),
            'sections': digest('|'.join(sections)),
            'section_count': len(sections),
            'component_count': len(components),
            '_components': components,
        })

    def added(entry, other):
        """What entry's main region holds that other's does not, and how many such components there are."""
        more = sorted(entry['_components'] - other['_components'])
        return more[:ADDS_SHOWN], len(more)

    # A state file is compared with its own view, and stands for no other file.
    by_path = {entry['path']: entry for entry in files}
    for entry in files:
        parent = state_parent(entry['path'], by_path)
        # A state of a state (single--comments--closed.html) belongs to the view itself.
        while parent and state_parent(parent, by_path):
            parent = state_parent(parent, by_path)
        if parent:
            entry['role'] = 'state'
            entry['of'] = by_path[parent]['name']
            entry['adds'], entry['adds_count'] = added(entry, by_path[parent])

    templates = collections.OrderedDict()
    for entry in files:
        if entry.get('role') != 'state':
            templates.setdefault(entry['template'], []).append(entry)
    summary = collections.OrderedDict()
    for key, members in templates.items():
        # The representative is, of the files with the commonest section structure, the first
        # of those whose main region holds the most: its analysis then covers the most files.
        commonest = collections.Counter(member['sections'] for member in members).most_common(1)[0][0]
        representative = max((member for member in members if member['sections'] == commonest), key=lambda member: member['component_count'])
        for member in members:
            if member is representative:
                member['role'] = 'representative'
                continue
            by = [what for what, key in (('sections', 'sections'), ('stylesheets', 'css_set'), ('inline_styles', 'inline_css')) if member[key] != representative[key]]
            more, count = added(member, representative)
            if count:
                by.append('components')
                member['adds'], member['adds_count'] = more, count
            member['role'] = 'differs' if by else 'same'
            member['like'] = representative['name']
            if by:
                member['differs_by'] = by
        summary[key] = {
            'representative': representative['path'],
            'same': [member['path'] for member in members if member['role'] == 'same'],
            'differs': [member['path'] for member in members if member['role'] == 'differs'],
            'states': [entry['path'] for entry in files if entry.get('role') == 'state' and entry['of'] in {member['name'] for member in members}],
        }
    for entry in files:
        del entry['_components']

    analyse = sum(1 for entry in files if entry['role'] in ('representative', 'differs'))
    document = {'dir': root, 'files': files, 'stylesheets': stylesheets, 'inline_styles': inline_styles, 'css_sets': css_sets, 'templates': summary}
    text = json.dumps(document, indent=2) + '\n'
    if args.out:
        os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
        with open(args.out, 'w', encoding='utf-8') as handle:
            handle.write(text)
        for key, group in summary.items():
            extra = ''
            if group['same'] or group['differs'] or group['states']:
                extra = '  (+%d same, %d differ, %d state)' % (len(group['same']), len(group['differs']), len(group['states']))
            print('%s  %s%s' % (key, group['representative'], extra))
    else:
        sys.stdout.write(text)
    states = sum(1 for entry in files if entry['role'] == 'state')
    print('H2BT_GROUPS files=%d stylesheets=%d inline_styles=%d templates=%d analyse=%d states=%d out=%s' % (len(files), len(stylesheets), len(inline_styles), len(summary), analyse, states, args.out or '-'))


if __name__ == '__main__':
    main()
