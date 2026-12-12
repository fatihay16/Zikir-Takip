import tarfile, tempfile, os, subprocess, json, binascii
from pathlib import Path
archive=Path("zikir-tam-yedek-GUVENLI-KOPYA.tar")
tmp=Path("/tmp/zikir-inspect"); tmp.mkdir(exist_ok=True)
with tarfile.open(archive,"r:*") as t:
    names=t.getnames()
    print("TAR_ENTRIES",len(names))
    for n in names:
        if "leveldb" in n.lower() or n.endswith(".ldb") or n.endswith(".log"):
            m=t.getmember(n)
            print("ENTRY",n,m.size)
    t.extractall(tmp)
try:
    import plyvel
except Exception as e:
    print("PLYVEL_IMPORT_ERROR",repr(e)); raise
for p in tmp.rglob("*"):
    if p.is_dir() and ((p/"CURRENT").exists() or (p/"CURRENT").is_symlink()):
        print("\\nLEVELDB",p)
        try:
            db=plyvel.DB(str(p),create_if_missing=False)
            count=0
            for k,v in db:
                print("KV",binascii.hexlify(k).decode(),repr(k[:200]),"VAL_LEN",len(v),"VAL_HEX",binascii.hexlify(v[:500]).decode(),"VAL_ASCII",repr(v[:300]))
                count+=1
                if count>=100: break
            print("KV_COUNT_SHOWN",count)
            db.close()
        except Exception as e: print("DB_ERROR",repr(e))
