import tarfile, json
from pathlib import Path
import plyvel

archive = Path('zikir-tam-yedek-GUVENLI-KOPYA.tar')
tmp = Path('/tmp/zikir-inspect')
tmp.mkdir(exist_ok=True)
with tarfile.open(archive, 'r:*') as tar:
    tar.extractall(tmp)

local_db = next((p for p in tmp.rglob('leveldb') if 'Local Storage' in str(p) and (p / 'CURRENT').exists()), None)
if local_db is None: raise SystemExit('Yedekte Local Storage LevelDB bulunamadı.')
daily = None
library = None
db = plyvel.DB(str(local_db), create_if_missing=False)
try:
    for key, value in db:
        if key.endswith(b'\x00\x01zikirTakipState'):
            daily = json.loads(value[1:].decode('utf-8') if value[:1] == b'\x01' else value.decode('utf-8'))
        elif key.endswith(b'\x00\x01zikirKutuphaneState'):
            library = json.loads(value[1:].decode('utf-8') if value[:1] == b'\x01' else value.decode('utf-8'))
finally:
    db.close()
if not isinstance(daily, dict) or not daily: raise SystemExit('Geçmiş zikir kaydı JSON olarak çıkarılamadı.')
if not isinstance(library, dict): library = {}
dates = sorted({k[:10] for k in daily if len(k) >= 11 and k[4:5] == '-' and k[7:8] == '-' and k[10:11] == '_'})
total_count = sum(int(v.get('count', 0) or 0) for v in daily.values() if isinstance(v, dict))
out = Path('embedded-zikir-backup.json')
out.write_text(json.dumps({'daily': daily, 'library': library}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print('EMBEDDED_BACKUP_CREATED', out.stat().st_size)
print('DAILY_RECORD_KEYS', len(daily))
print('HISTORICAL_DAYS', len(dates))
print('DATE_RANGE', dates[0] if dates else '-', dates[-1] if dates else '-')
print('TOTAL_ZIKIR_COUNT', total_count)
print('LIBRARY_KEYS', len(library))