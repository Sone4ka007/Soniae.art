"""Stage the already-public physics bank in the Pages build, never in Git."""
import argparse, concurrent.futures, gzip, hashlib, json, os, re, shutil, tempfile, time
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError

MANIFEST = json.loads("{\"fast-v1-index.json.gz\":{\"sha256\":\"9cccd8137ea62a55687379993cc0921ea5c203f0008aea31f3606af3bb0806be\",\"size\":89277},\"fast-v1-p01.json.gz\":{\"sha256\":\"35fa16e4b03b15fe063ea9a85869d109e66e2031a39c4f83e42c62ceff56e1f7\",\"size\":445353},\"fast-v1-p02.json.gz\":{\"sha256\":\"7d60d9a68d85012276a9de1af1c88ad19b6443552a5d00a82f4c1526990b86a7\",\"size\":609692},\"fast-v1-p03.json.gz\":{\"sha256\":\"b96b3bc9e581f285534206e7b92f7a8d7ae3cd220177a147136d6e89e62c3c1b\",\"size\":593347},\"fast-v1-p04.json.gz\":{\"sha256\":\"97bea102ed7bcee399c9b5bbddf68b54d6bb04b908c347e25931bd726d6b6378\",\"size\":611059},\"fast-v1-p05.json.gz\":{\"sha256\":\"f7d0f957e65b496a02d514abead95621154e448e94708ffbdb893458fc6367f5\",\"size\":622075},\"fast-v1-p06.json.gz\":{\"sha256\":\"3584fae8ddc121e6a980060bf06f0fd0dd2386704b4274dbe61ce737db11057a\",\"size\":601281},\"fast-v1-p07.json.gz\":{\"sha256\":\"1da0e1c8e0b7aa96d9bf42f36bce45cd4b92869638d19dffbf95623572eec128\",\"size\":599736},\"fast-v1-p08.json.gz\":{\"sha256\":\"2ed22f6c49c3eb87a46eab424d7e9bc3bc56eacb22c8eebc6966326b10ed6798\",\"size\":595181},\"fast-v1-p09.json.gz\":{\"sha256\":\"06c5e10d602ffcc51c824080c5eb71855fa1e02d5e3551d626ea6ed5cb5a9866\",\"size\":628521},\"fast-v1-p10.json.gz\":{\"sha256\":\"70b587757d1dc285373654160361adb658f05409c4042cd2cd8cb8bdf5ca41c5\",\"size\":734857},\"fast-v1-p11.json.gz\":{\"sha256\":\"a53faadbfa6a4a6decb156460892651e47be76ca5a9ecb897998860634f63d33\",\"size\":659612},\"fast-v1-p12.json.gz\":{\"sha256\":\"86ea76a3e031a259ac48ce40a633a2827fc2b66861040dbf775386cd401cf6aa\",\"size\":683378},\"fast-v1-p13.json.gz\":{\"sha256\":\"4782fccd751de4a5b900745b13b62bcaabf76744977a6bc57692cffd1dfc81b0\",\"size\":731826},\"fast-v1-p14.json.gz\":{\"sha256\":\"2f7527489c584cc4713d2c11fc2c474ddf37bc0eccc50aefd23ad38e4e1f946c\",\"size\":627085},\"fast-v1-p15.json.gz\":{\"sha256\":\"358dfaf15f21d94872078073af4a7bfeed4deb7dfb715b26ac6170c46d90f783\",\"size\":593824},\"fast-v1-p16.json.gz\":{\"sha256\":\"db292f23f7a1f32b36eaf41db1d0eb50fd0b4b561db13c8c28939ec76e245b75\",\"size\":604435},\"fast-v1-p17.json.gz\":{\"sha256\":\"aa8f63a6a872f4d0b7dff34bef8ded64dce4723ef7b59c647db76dfc53b27a5a\",\"size\":719546},\"fast-v1-p18.json.gz\":{\"sha256\":\"8da5966b35494d351a3658607204f40f19038d8aadd1e4adcaf6ade2e32cfaa0\",\"size\":679066},\"fast-v1-p19.json.gz\":{\"sha256\":\"0e58e0d6353e296b0873d8a6ae9fb7b9f781806a759d09bad97ed64c514dc84d\",\"size\":665501},\"fast-v1-p20.json.gz\":{\"sha256\":\"59d01477347933d44041fcbe80db1f685d2eff9a3f4afe2dcfe5ba02a9b9cd61\",\"size\":662624},\"fast-v1-p21.json.gz\":{\"sha256\":\"d601b689c9f7882761e0b7e5ccb34b42d1d2949ed6c80dba24b2850426bab992\",\"size\":685557},\"fast-v1-p22.json.gz\":{\"sha256\":\"8008f7259b69381743afb624216ff65527cecd3e2bc3499138ab603a37103952\",\"size\":662605},\"fast-v1-p23.json.gz\":{\"sha256\":\"8b9f9a5f895b76d863915eeb19be254b385d2fad82346eac2404234ac585ee9e\",\"size\":697198},\"fast-v1-p24.json.gz\":{\"sha256\":\"3dd3e1a9d9d6d0d479fbf8f71df3122b34252b04dc1a5f01f90b06a08c7e69da\",\"size\":651528},\"fast-v1-p25.json.gz\":{\"sha256\":\"697432f9cd13196831c7cbcc5e24998d4ab975dada3e61ab074c7fc8bb378e6b\",\"size\":659886},\"fast-v1-p26.json.gz\":{\"sha256\":\"359cf3d189ff6622f5d22e68b77fa684c18d5511e8f16edd4cd899a25e84cb70\",\"size\":631995},\"fast-v1-p27.json.gz\":{\"sha256\":\"c85b89bcf970d6bcd5a244c6fc418349d63e01e1360b8ededa870b900e97536d\",\"size\":631120},\"fast-v1-p28.json.gz\":{\"sha256\":\"eb47811d538d4c0cbfc2550723d730e0e828f9ea362137d80d1c0d186a0f4de6\",\"size\":608917},\"fast-v1-p29.json.gz\":{\"sha256\":\"700f0e94765c419ca2e0f1f4e8814f6070403106dceda93d43556b7599dcadc0\",\"size\":888625},\"fast-v1-p30.json.gz\":{\"sha256\":\"07df56b9b140b6faa45050b29b30844c553ef82e1379b8413bee148c10bb4c9e\",\"size\":727281},\"fast-v1-p31.json.gz\":{\"sha256\":\"ca9f170fcdc1cf16e03fd7d15cdea3d465477012da90c71950d1e0684f7a3f93\",\"size\":624947},\"fast-v1-p32.json.gz\":{\"sha256\":\"d4d5a993fae7c5fa84ae29cfd25a789f439017ab16c730816a2efe4c88609773\",\"size\":632656},\"fast-v1-p33.json.gz\":{\"sha256\":\"c281731d0d494745e5b86d517d5d8b6e21667fdfd5c2da3519a27cdafb243a34\",\"size\":535418},\"fast-v1-p34.json.gz\":{\"sha256\":\"6c0c41c36ab8ccce9e8b62e67548406d9762c10f5f56cf78d2db866b7d622982\",\"size\":627185},\"fast-v1-p35.json.gz\":{\"sha256\":\"8670ef1afe83b75267e38df66b8fdce871fc8e526c6528e30520b96e4734e0a3\",\"size\":557636},\"fast-v1-p36.json.gz\":{\"sha256\":\"eca9d6390e1c75d36e0e1c69803b91ab54d7dfd877bb07ae749c58cf574901f3\",\"size\":627483},\"fast-v1-p37.json.gz\":{\"sha256\":\"3b91300c6b77eb229d0e29b3d13e44dfd5884b9fb21faa60f83df8bf89a0045e\",\"size\":588533},\"fast-v1-p38.json.gz\":{\"sha256\":\"f4b113f52a17e8aba88d5d5bc7b5dd9f6adf7b46afa440409debbb88897bc103\",\"size\":666902},\"fast-v1-p39.json.gz\":{\"sha256\":\"cf8ef7df7bb2231909f4db033f987ae3596597b33eec3ada6e49c3270995b3fd\",\"size\":615795},\"fast-v1-p40.json.gz\":{\"sha256\":\"48cae87b2f3d56cbf64a0da716f2653ef1b0015f8015e4f4da5e350a77fee3a9\",\"size\":614936},\"fast-v1-p41.json.gz\":{\"sha256\":\"c57741ca076d2d2d9111b80c93594cdc3d1c2453775b934511956590b21d8031\",\"size\":637410},\"fast-v1-p42.json.gz\":{\"sha256\":\"cfb5e2773595cc62a34fd4ab3ae367fcd5ce8ec2a453f5a2a5d568eb839e1d69\",\"size\":596118},\"fast-v1-p43.json.gz\":{\"sha256\":\"75ce26e3c77af9fe7e8fe40a6dbe9cfbf893f26351c9aa3ce1b0fab1e234af64\",\"size\":396257}}")
CONFIG = Path("chinese/config/supabase.js")
PROJECT = "https://miarbpjsdglfgsksvovd.supabase.co"
BUCKET = "engineering-physics-bank"

def checked(name, blob):
    m = MANIFEST[name]
    if len(blob) != m["size"] or hashlib.sha256(blob).hexdigest() != m["sha256"]:
        raise ValueError(f"{name}: integrity mismatch")
    raw = gzip.decompress(blob)
    data = json.loads(raw)
    if data["schema"] != 2:
        raise ValueError(f"{name}: wrong schema")
    return raw, data

def stage(fetch, dest):
    dest = Path(dest)
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest.parent) as tmp:
        tmp = Path(tmp)
        def one(name):
            raw, data = checked(name, fetch(name))
            (tmp / name.removesuffix(".gz")).write_bytes(raw)
            return name, data
        with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
            result = dict(pool.map(one, MANIFEST))
        index = result.pop("fast-v1-index.json.gz")
        tasks = index["tasks"]
        pages = [int(n) for group in result.values() for n in group["pages"]]
        expected = {f"{v}-{n}" for v in range(1,31) for n in range(1,27)}
        if {t["id"] for t in tasks} != expected or len(tasks) != 780 or len(pages) != len(set(pages)) or set(pages) != set(map(int,index["pageNumbers"])):
            raise ValueError("Incomplete or inconsistent public snapshot")
        # No partial mirror is published.
        if dest.exists():
            shutil.rmtree(dest)
        shutil.copytree(tmp, dest)
    print(f"Staged 780 tasks and {len(pages)} pages from {len(MANIFEST)} verified public objects")

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dest",required=True)
    parser.add_argument("--cache",required=True)
    parser.add_argument("--fixture")
    args = parser.parse_args()
    cache = Path(args.cache)
    cache.mkdir(parents=True,exist_ok=True)
    if args.fixture:
        stage(lambda name:(Path(args.fixture)/name).read_bytes(),args.dest)
        return
    config=CONFIG.read_text(encoding="utf-8")
    url=re.search(r"url:\s*['\"]([^'\"]+)['\"]",config).group(1).rstrip("/")
    key=re.search(r"publishableKey:\s*['\"]([^'\"]+)['\"]",config).group(1)
    if url != PROJECT or not key.startswith("sb_publishable_"):
        raise ValueError("Unexpected public project configuration")
    def fetch(name):
        # Re-check public access every deployment, even for cached objects;
        # never materialize from a privileged key or a closed object.
        endpoint=f"{url}/storage/v1/object/authenticated/{BUCKET}/{name}"
        item=cache/name
        if item.exists():
            cached=item.read_bytes()
            try:
                checked(name,cached)
                # Range access verifies the current anonymous read permission.
                request=Request(endpoint,headers={"apikey":key,"Range":"bytes=0-0"})
                with urlopen(request,timeout=12) as res:
                    if res.status == 206:
                        if res.read(2) != cached[:1]:
                            raise ValueError("Cached object's first byte changed")
                    elif res.status == 200:
                        # Some storage versions ignore Range.
                        current=res.read(MANIFEST[name]["size"]+1)
                        checked(name,current)
                    else:
                        raise ValueError("Public read failed")
                return cached
            except (HTTPError, OSError):
                raise
            except ValueError:
                pass
        for attempt in range(2):
            try:
                with urlopen(Request(endpoint,headers={"apikey":key}),timeout=20) as res:
                    blob=res.read(MANIFEST[name]["size"]+1)
                checked(name,blob)
                item.write_bytes(blob)
                return blob
            except (HTTPError,OSError) as exc:
                if isinstance(exc,HTTPError) and 400 <= exc.code < 500 and exc.code != 429:
                    raise
                if attempt:
                    raise
                time.sleep(1)
    stage(fetch,args.dest)

if __name__=="__main__":
    main()
