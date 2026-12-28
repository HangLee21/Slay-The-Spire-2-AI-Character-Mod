"""Bind the three Playwright CLI results to the HTML and media actually reviewed."""
from pathlib import Path
import hashlib
import json
import sys


def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def verify(root):
    qa = root / 'output/playwright'
    site = qa / 'site'
    paths = ['照影对照.html', '能力图鉴.html', '同帧对照.html', '留白-照影.mp4',
             '映片/月落.mp4', *(f'映片/{n:02d}.mp4' for n in range(28))]
    media = {k:digest(site / k) for k in paths}
    modified = max((site / k).stat().st_mtime_ns for k in paths)

    def tested(tag):
        log = qa / (tag + '-check.log')
        raw = log.read_text('utf-8-sig')
        if log.stat().st_mtime_ns < modified or '### Error' in raw or not raw.startswith('### Result'):
            raise ValueError('Re-run the browser test for ' + tag)
        data, _ = json.JSONDecoder().raw_decode(raw.split('\n', 1)[1].lstrip())
        if data['errors'] or len(data['rows']) < 5:
            raise ValueError('Missing viewport checks for ' + tag)
        return data

    album, duet, still = (tested(tag) for tag in ('album', 'duet', 'slides'))
    if (not album['loopbackOnly'] or len(set(album['opened'])) != 28 or
            not all(album[k] for k in ('seek','rates','loop'))):
        raise ValueError('Gallery incomplete')
    if (not duet['loopbackOnly'] or duet['chapters'] != 9 or len(duet['rates']) != 3 or
            len(duet['loops']) != 2 or not duet['sync']):
        raise ValueError('Comparison incomplete')
    if (not still['offline'] or len(set(still['screens'])) != 5 or not still['drag'] or not still['keyboard']):
        raise ValueError('Wipe incomplete')
    stats = dict(media=media, album=album, comparison=duet, slider=still)
    (root / 'players-check.json').write_text(json.dumps(stats, ensure_ascii=False, indent=2)+'\n',encoding='utf-8')
    print('PLAYERS_VERIFIED 28 clips, 9 chapters, 5 pairs,',len(media),'files')


if __name__ == '__main__':
    verify(Path(sys.argv[1]).resolve())
