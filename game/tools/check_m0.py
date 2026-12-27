"""Check source/test lobster-trace annotations independently of Node tests."""
import argparse
import re
from pathlib import Path
import xml.etree.ElementTree as ET

root = Path(__file__).resolve().parents[2]
xml = ET.parse(root / 'docs/design.xml')
all_ids = [node.attrib['id'] for node in xml.iter() if 'id' in node.attrib]
if len(all_ids) != len(set(all_ids)):
    raise SystemExit('Duplicate design, capability or requirement ID')
all_nodes = xml.findall('.//requirement')
all_reqs = {r.attrib['id']: (r.attrib['work'], r.attrib['test']) for r in all_nodes}
if not all_reqs or len(all_reqs) != len(all_nodes):
    raise SystemExit('Empty design or duplicate requirements')

scopes = {
    'WA': ['WA'],
    'WB': ['WB'],
    'WC': ['WC'],
    'WD': ['WD'],
    'WE': ['WE'],
    'WF': ['WF'],
    'M2': ['WC', 'WD', 'WE', 'WF'],
    'WG': ['WG'],
    'WH': ['WH'],
    'WJ': ['WJ'],
    'WK': ['WK'],
    'WL': ['WL'],
    'M3': ['WG', 'WH', 'WJ', 'WK'],
    'M7': ['WO'],
    'WO': ['WO'],
    'M8': ['WP'],
    'WP': ['WP'],
    'M14': ['WV'],
    'WV': ['WV'],
    'M15': ['WW'],
    'WW': ['WW'],
    'M17': ['WX'],
    'WX': ['WX'],
    'M16': ['WY'],
    'WY': ['WY'],
    'M18': ['WZ'],
    'WZ': ['WZ'],
    'E19': ['E19'], 'M19': ['E19'],
    'E20': ['E20'], 'M20': ['E20'],
    'E21': ['E21'], 'M21': ['E21'],
    'E22': ['E22'], 'M22': ['E22'],
    'E23': ['E23'], 'M23': ['E23'],
    'E24': ['E24'], 'M24': ['E24'],
    'E25': ['E25'], 'M25': ['E25'],
    'E26': ['E26'], 'M26': ['E26'],
    'E27': ['E27'], 'M27': ['E27'],
    'E28': ['E28'], 'M28': ['E28'],
    'P0': ['E19', 'E20', 'E21', 'E22'],
    'P1': ['E23', 'E24', 'E25', 'E26', 'E27'],
    'P2': ['E28'],
    'M13': ['WU'],
    'WU': ['WU'],
    'M12': ['WT'],
    'WT': ['WT'],
    'A1': ['A1'],
    'A2': ['A2'],
    'A3': ['A3'],
    'A4': ['A4'],
    'AI': ['A1', 'A2', 'A3', 'A4'],
    'M11': ['WS'],
    'WS': ['WS'],
    'M10': ['WR'],
    'WR': ['WR'],
    'M9': ['WQ'],
    'WQ': ['WQ'],
    'M6': ['WN'],
    'WN': ['WN'],
    'M5': ['WM'],
    'WM': ['WM'],
    'M4': ['WL'],
    'TR': ['TR'],
    'MQ': ['MQ'],
    'ALL': ['WA', 'WB', 'WC', 'WD', 'WE', 'WF', 'WG', 'WH', 'WJ', 'WK', 'WL', 'WM', 'WN', 'WO', 'WP', 'WQ', 'WR', 'WS', 'WT', 'A1', 'A2', 'A3', 'A4', 'WU', 'WV', 'WW', 'WX', 'WY', 'WZ', 'E19', 'E20', 'E21', 'E22', 'E23', 'E24', 'E25', 'E26', 'E27', 'E28', 'TR', 'MQ'],
}

# (strict_sources, optional_sources, test_globs)
package_files = {
    'WA': (['game/data/**/*.mts'], [], ['game/tests/contracts/**/*.mts']),
    'WB': (['game/core/drill.mts', 'game/tools/build.mts', 'game/ui/game.js'], [], ['game/tests/integration/drill.test.mts']),
    'WC': (['game/core/tactics.mts', 'game/core/storage.mts'], ['game/ui/tactics.js'], ['game/tests/tactics.test.mts']),
    'WD': (['game/core/tactics.mts', 'game/core/storage.mts'], ['game/ui/tactics.js'], ['game/tests/tactics.test.mts']),
    'WE': (['game/core/tactics.mts', 'game/core/storage.mts'], ['game/ui/tactics.js'], ['game/tests/tactics.test.mts']),
    'WF': (['game/core/tactics.mts', 'game/core/storage.mts'], ['game/ui/tactics.js'], ['game/tests/tactics.test.mts']),
    'WG': (['game/scenarios/scen_3.mts'], [], ['game/tests/integration/scen3_setup.test.mts']),
    'WH': (['game/core/supply.mts'], [], ['game/tests/unit/supply.test.mts']),
    'WJ': (['game/core/actions.mts'], [], ['game/tests/unit/actions.test.mts']),
    'WK': (['game/core/outcome.mts'], [], ['game/tests/unit/outcome.test.mts']),
    'WO': (['game/core/opening.mts'], ['game/core/campaign.mts','game/tools/release.mts','game/ui/release.js'], ['game/tests/integration/opening.test.mts']),
    'WP': (['game/core/events.mts', 'game/scenarios/catalog.mts'], ['game/core/campaign.mts', 'game/core/tactics.mts', 'game/tools/release.mts', 'game/ui/release.js'], ['game/tests/integration/scenarios.test.mts']),
    'WT': ([], ['game/ui/release.js'], ['game/tests/integration/play.test.mts']),
    'A1': (['game/ai/owner.mts', 'game/ai/legal.mts'], ['game/tools/release.mts', 'game/ui/opponent.js'], ['game/tests/integration/ai.test.mts']),
    'A2': (['game/ai/evaluate.mts', 'game/ai/planner.mts'], ['game/ai/legal.mts', 'game/ai/owner.mts'], ['game/tests/integration/ai.test.mts']),
    'A3': (['game/ui/opponent.js'], ['game/ai/owner.mts', 'game/tools/release.mts', 'game/ui/release.js'], ['game/tests/integration/ai.test.mts']),
    'WV': (['game/ui/atlas.js'], ['game/ui/release.js'], ['game/tests/integration/play.test.mts']),
    'WW': (['game/ui/cinema.js'], ['game/ui/release.js'], ['game/tests/integration/play.test.mts']),
    'WX': (['game/ui/command.js'], ['game/ui/release.js'], ['game/tests/integration/play.test.mts']),
    'WY': (['game/ai/strategy.mts'], ['game/ui/opponent.js','game/ai/planner.mts'], ['game/tests/integration/ai.test.mts']),
    'WZ': (['game/ui/review.js','game/core/history.mts'], ['game/ui/release.js','game/core/campaign.mts'], ['game/tests/integration/play.test.mts']),
    'E19': (['game/ent/moments.mts', 'game/ui/moments.js'], ['game/ui/release.js', 'game/tools/release.mts'], ['game/tests/integration/moments.test.mts']),
    'E20': (['game/ent/medals.mts'], ['game/ui/collection.js', 'game/ui/release.js', 'game/tools/release.mts'], ['game/tests/integration/medals_career.test.mts']),
    'E21': (['game/ent/career.mts'], ['game/ui/collection.js', 'game/ui/release.js', 'game/tools/release.mts'], ['game/tests/integration/medals_career.test.mts']),
    'E22': (['game/ent/honours.mts'], ['game/ui/collection.js', 'game/ui/release.js', 'game/tools/release.mts'], ['game/tests/integration/medals_career.test.mts']),
    'E23': (['game/ent/archive.mts'], ['game/ui/collection.js', 'game/ui/release.js', 'game/tools/release.mts'], ['game/tests/integration/history_film.test.mts']),
    'E24': (['game/ent/contrast.mts'], ['game/ui/collection.js', 'game/ui/release.js', 'game/tools/release.mts'], ['game/tests/integration/history_film.test.mts']),
    'E25': (['game/ent/film.mts'], ['game/ui/collection.js', 'game/ui/release.js', 'game/tools/release.mts'], ['game/tests/integration/history_film.test.mts']),
    'E26': (['game/ent/ambience.mts', 'game/ui/ambience.js'], ['game/ui/release.js', 'game/tools/release.mts'], ['game/tests/integration/ambience_hall_collection.test.mts']),
    'E27': (['game/ent/hall.mts', 'game/ui/hall.js'], ['game/ui/release.js', 'game/tools/release.mts'], ['game/tests/integration/ambience_hall_collection.test.mts']),
    'E28': (['game/ent/collection.mts', 'game/ui/collection.js'], ['game/ui/release.js', 'game/tools/release.mts'], ['game/tests/integration/ambience_hall_collection.test.mts']),
    'TR': (['game/ui/lesson.js','game/ui/training.js'], [], ['game/tests/integration/play.test.mts']),
    'MQ': (['game/ui/quick.js'], [], ['game/tests/integration/play.test.mts']),
    'WU': (['game/ui/playback.js'], ['game/ui/release.js', 'game/ui/opponent.js'], ['game/tests/integration/playback.test.mts']),
    'A4': ([], ['game/ai/planner.mts', 'game/ai/evaluate.mts'], ['game/tests/integration/ai.test.mts']),
    'WS': (['game/ui/sound.js'], ['game/ui/release.js', 'game/tools/release.mts'], ['game/tests/integration/sound.test.mts']),
    'WR': ([], ['game/core/campaign.mts', 'game/core/fullrules.mts', 'game/ui/release.js'], ['game/tests/integration/preflight.test.mts']),
    'WQ': (['game/core/fullrules.mts'], ['game/core/campaign.mts', 'game/core/tactics.mts', 'game/core/field.mts', 'game/tools/release.mts', 'game/ui/release.js'], ['game/tests/integration/fullrules.test.mts']),
    'WN': ([], ['game/core/campaign.mts','game/ui/release.js'], ['game/tests/integration/play.test.mts']),
    'WM': (['game/core/field.mts'], ['game/core/campaign.mts','game/ui/release.js'], ['game/tests/integration/field.test.mts']),
    'WL': (['game/core/campaign.mts', 'game/tools/release.mts'], ['game/ui/release.js'], ['game/tests/integration/release.test.mts']),
}

parser = argparse.ArgumentParser()
parser.add_argument('work', nargs='?', choices=list(scopes.keys()), default='WA')
scope = parser.parse_args().work
target_works = scopes[scope]
requirements = {rid: meta for rid, meta in all_reqs.items() if meta[0] in target_works}
cases = (root / 'docs/test_cases.md').read_text(encoding='utf-8')
if not requirements:
    raise SystemExit(f'Empty scope for {scope}')

func_pattern = r'\s*(?:export\s+)?(?:async\s+)?function\s+(\w+)'
test_pattern = r"test\('([^']+)'"


def scan_files(globs, pattern, allowed_ids, require_all=True, tests=False):
    links = {key: [] for key in requirements}
    files = sorted({file for g in globs for file in root.glob(g)})
    if not files:
        raise SystemExit(f'No files matched: {globs}')
    for path in files:
        lines = path.read_text(encoding='utf-8').splitlines()
        found = set()
        for i, line in enumerate(lines):
            match = re.match(pattern, line)
            if not match:
                continue
            name = match.group(1)
            where = f'{path.relative_to(root).as_posix()}:{i+1} {name}'
            j = i + 1
            while j < len(lines) and lines[j].strip().startswith('// lobster-trace:'):
                key = lines[j].split(':', 1)[1].strip()
                if key not in allowed_ids:
                    raise SystemExit(f'{where} invalid link {key}')
                if tests and allowed_ids[key][1] != name:
                    raise SystemExit(f'{where} invalid link {key}')
                if key in links:
                    links[key].append(where)
                found.add(j)
                j += 1
            if require_all and j == i + 1:
                raise SystemExit(f'{where} missing annotation')
        for i, line in enumerate(lines):
            if 'lobster-trace:' in line and i not in found:
                raise SystemExit(f'{path.relative_to(root).as_posix()}:{i+1} unattached annotation')
    return links


impl_links = {key: [] for key in requirements}
test_links = {key: [] for key in requirements}

seen_strict, seen_opt, seen_tests = [], [], []
for pkg in target_works:
    s_globs, o_globs, t_globs = package_files[pkg]
    for g in s_globs:
        if g not in seen_strict:
            seen_strict.append(g)
    for g in o_globs:
        if g not in seen_opt:
            seen_opt.append(g)
    for g in t_globs:
        if g not in seen_tests:
            seen_tests.append(g)

# Keep strict single-package behavior for WA/WB, allow sibling M2 IDs in shared files.
for pkg in target_works:
    s_globs, o_globs, t_globs = package_files[pkg]
    all_ent = {'E19', 'E20', 'E21', 'E22', 'E23', 'E24', 'E25', 'E26', 'E27', 'E28'}
    allowed_works = {'WC', 'WD', 'WE', 'WF', 'WP', 'WQ', 'WR', 'WS', 'WT'} if pkg in {'WC', 'WD', 'WE', 'WF'} else ({'WC', 'WD', 'WE', 'WF', 'WL', 'WM', 'WN', 'WO', 'WP', 'WQ', 'WR', 'WS', 'WT', 'A1', 'A2', 'A3', 'A4', 'WU', 'WV', 'WW', 'WX', 'WY', 'WZ'} | all_ent) if pkg in ({'WP', 'WQ', 'WR', 'WS', 'WT', 'A1', 'A2', 'A3', 'A4', 'WU', 'WV', 'WW', 'WX', 'WY', 'WZ'} | all_ent) else {'WL', 'WM', 'WN', 'WO', 'WP', 'WQ', 'WR', 'WS', 'WT', 'A1', 'A2', 'A3', 'A4', 'WU', 'WV', 'WW', 'WX', 'WY', 'WZ'} if pkg in {'WL', 'WM', 'WN', 'WO'} else {pkg}
    if 'game/core/campaign.mts' in s_globs + o_globs:
        allowed_works.add('WZ')
    if 'game/tests/integration/play.test.mts' in t_globs:
        allowed_works.update({'MQ','TR','WN','WT','WV','WW','WX','WZ'})
    allowed_ids = {rid: meta for rid, meta in all_reqs.items() if meta[0] in allowed_works}
    for src_globs, strict in [(s_globs, True), (o_globs, False)]:
        if not src_globs:
            continue
        found = scan_files(src_globs, func_pattern, allowed_ids, require_all=strict, tests=False)
        for key, items in found.items():
            for item in items:
                if item not in impl_links[key]:
                    impl_links[key].append(item)
    found_t = scan_files(t_globs, test_pattern, allowed_ids, require_all=True, tests=True)
    for key, items in found_t.items():
        for item in items:
            if item not in test_links[key]:
                test_links[key].append(item)

for key, (work, name) in requirements.items():
    if not impl_links[key] or not test_links[key] or cases.count(f'| {name} | {key} | {work} |') != 1:
        raise SystemExit(f'{key}: missing implementation, case or test')
    print(key, '=>', ', '.join(impl_links[key]), '=>', ', '.join(test_links[key]))
print(f'{scope} links: {len(requirements)}/{len(requirements)}. No behavior tests executed here.')
