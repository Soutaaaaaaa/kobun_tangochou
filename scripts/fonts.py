"""アプリで使う文字だけの書体ファイルを作る（public/fonts/・src/app/fonts.css・src/lib/font-files.ts）。

使い方：pip install fonttools brotli のあと、リポジトリの一番上で
  python3 scripts/fonts.py <元の書体を置くフォルダ>
元の書体（OFL）は、なければ google/fonts から取ってくる。
どの束にもない文字は端末の書体で出る。めずらしい漢字の単語を足したときは、作り直す。
"""
import glob, hashlib, json, os, re, sys, urllib.request
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from fontTools import subset

SRC = sys.argv[1]
URL = "https://raw.githubusercontent.com/google/fonts/main/ofl/"
K, M, B = "Zen Kaku Gothic New", "Zen Old Mincho", "Yuji Boku"
# 書体・太さ・短い名前・元のファイル
FACES = [
    (K, 400, "k4", "zenkakugothicnew/ZenKakuGothicNew-Regular.ttf"),
    (K, 500, "k5", "zenkakugothicnew/ZenKakuGothicNew-Medium.ttf"),
    (K, 700, "k7", "zenkakugothicnew/ZenKakuGothicNew-Bold.ttf"),
    (M, 600, "m6", "zenoldmincho/ZenOldMincho-SemiBold.ttf"),
    (M, 900, "m9", "zenoldmincho/ZenOldMincho-Black.ttf"),
]


def chars(files, pick=None):
    return set(count(files, pick))


def count(files, pick=None):
    out = Counter()
    for f in files:
        s = open(f).read()
        s = re.sub(r"/\*.*?\*/", "", s, flags=re.S)
        s = re.sub(r"(?m)(?<!:)//.*$", "", s)
        out.update("".join(re.findall(pick, s)) if pick else s)
    return Counter({c: n for c, n in out.items() if ord(c) > 0x7F})


def groups():
    ts = [f for f in glob.glob("src/**/*.ts*", recursive=True) if "font-files" not in f]
    # 判定だけに使い、画面に出ない文字の表
    ts = [f for f in ts if not re.search("synonyms-raw|mean-yomi|answer-match", f)]
    data = [f for f in ts if re.search("raw|changelog|distractors", f)]
    game = [f for f in ts if "hyakki" in f and f not in data]
    base = {chr(c) for r in ((0x20, 0x7F), (0xA0, 0x100), (0x3000, 0x3100), (0xFF01, 0xFF5F)) for c in range(*r)}
    base |= set("–—‘’“”…‥•※←↑→↓−×÷○●◎△▲▽▼□■◇◆☆★①②③④⑤⑥⑦⑧⑨⑩〇％")
    jis = {bytes((0xA0 + k, 0xA0 + t)).decode("euc_jp", "ignore") for k in range(16, 48) for t in range(1, 95)} - {""}
    front = [f for f in ts if f not in data and f not in game]
    ui = chars(front)
    sets = {"base": base, "ui": ui}
    # 明朝体はファイルが大きく、画面の言葉では少ししか使わないので、「画面の言葉」も分ける
    words = [c for c, _ in sorted(count(front).items(), key=lambda x: (-x[1], x[0])) if c not in base]
    parts = {f"u{i // 80 + 1}": set(words[i : i + 80]) for i in range(0, len(words), 80)}
    # 残りは、よく使う順に小さく分ける（大きくまとめると、数文字のために全部を読むことになり、遅い回線ではかえって遅い）
    order = lambda n, gone: [c for c, _ in sorted(n.items(), key=lambda x: (-x[1], x[0])) if c not in gone]
    for name, size, cs in (("w", 160, order(count(data) + count(game), base | ui)), ("x", 400, sorted(jis))):
        cs = [c for c in cs if not any(c in v for v in sets.values())]
        for i in range(0, len(cs), size):
            sets[f"{name}{i // size + 1:02}"] = set(cs[i : i + size])
    done = set()
    for k, v in sets.items():
        sets[k] = v - done
        done |= v
    names = chars(game, r'(?:name|text|title|luck|say)\s*[:=]\s*[{(]?\s*["`]([^"`]*)') | chars(game, r'hy-brush[^>]*>([^<{]*)')
    brush = {"a": base & {chr(c) for c in range(0x3000, 0x3100)} | set("・「」、。！？") | names, "b": ui | chars(game) | base}
    brush["b"] -= brush["a"]
    return sets, parts, brush


def make(job):
    family, weight, short, path, name, cs = job
    o = subset.Options()
    o.flavor = "woff2"
    font = subset.load_font(os.path.join(SRC, os.path.basename(path)), o)
    have = sorted(ord(c) for c in cs if ord(c) in font.getBestCmap())
    s = subset.Subsetter(o)
    s.populate(unicodes=have)
    s.subset(font)
    tmp = os.path.join(SRC, f"{short}-{name}.woff2")
    subset.save_font(font, tmp, o)
    data = open(tmp, "rb").read()
    file = f"{short}-{name}-{hashlib.sha256(data).hexdigest()[:8]}.woff2"
    open("public/fonts/" + file, "wb").write(data)
    return family, weight, short, name, file, have, len(data)


def ranges(cps):
    out, a = [], None
    for c in cps + [None]:
        if a is None:
            a = z = c
        elif c is not None and c == z + 1:
            z = c
        else:
            out.append(f"U+{a:X}" + (f"-{z:X}" if z != a else ""))
            a = z = c
    return ",".join(out)


if __name__ == "__main__":
    os.makedirs("public/fonts", exist_ok=True)
    for f in glob.glob("public/fonts/*.woff2"):
        os.remove(f)
    brush = "yujiboku/YujiBoku-Regular.ttf"
    digits = "zenantique/ZenAntique-Regular.ttf"
    for p in [f[3] for f in FACES] + [brush, digits]:
        to = os.path.join(SRC, os.path.basename(p))
        if not os.path.exists(to):
            urllib.request.urlretrieve(URL + p, to)
    sets, parts, br = groups()
    split = {k: v for k, v in {**sets, **parts}.items() if k != "ui"}
    jobs = [(*f, n, sorted(cs)) for f in FACES for n, cs in (split if f[0] == M else sets).items()]
    jobs += [(B, 400, "b", brush, n, sorted(cs)) for n, cs in br.items()]
    # 筆文字の「1」は「7」に見えるので、数字だけこの字を使う（hyakki.css の .hy-brush）
    jobs += [("Zen Antique", 400, "d", digits, "num", list("0123456789"))]
    with ProcessPoolExecutor(4) as ex:
        made = list(ex.map(make, jobs))
    css = "/* scripts/fonts.py が作る。手で直さない */\n"
    for family, weight, short, name, file, have, size in made:
        css += f'@font-face{{font-family:"{family}";font-weight:{weight};font-display:swap;src:url("/fonts/{file}") format("woff2");unicode-range:{ranges(have)}}}\n'
    open("src/app/fonts.css", "w").write(css)
    path = {f"{m[2]}-{m[3]}": "/fonts/" + m[4] for m in made}
    core = [path[f"{f[2]}-{n}"] for f in FACES for n in (split if f[0] == M else sets) if n[0] != "x"]
    first = [path[k] for k in ("k4-base", "k5-base", "k7-base", "m9-base", "k4-ui", "k5-ui", "k7-ui", "k7-w01")]
    game = [path[k] for k in ("b-a", "b-b", "d-num")]
    game1 = [path[k] for k in ("k4-base", "k5-base", "k7-base", "k4-ui", "k5-ui", "k7-ui", "k4-w01", "k5-w01", "k7-w01", "b-a", "d-num")]
    v = hashlib.sha256(css.encode()).hexdigest()[:8]
    ts = "/* scripts/fonts.py が作る。手で直さない */\n"
    for n, doc, x in (("FONT_V", "書体の版", v), ("FONTS_CORE", "圏外用に残しておく書体", core), ("FONTS_GAME", "百鬼夜行モードのときに足す書体", game), ("FONTS_FIRST", "トップを開くとすぐ使う書体", first), ("FONTS_FIRST_GAME", "同じく、百鬼夜行モードのとき", game1)):
        ts += f"/** {doc} */\nexport const {n} = {json.dumps(x)};\n"
    open("src/lib/font-files.ts", "w").write(ts)
    tot = lambda l: sum(m[6] for m in made if "/fonts/" + m[4] in l) // 1024
    print("全部", sum(m[6] for m in made) // 1024, "KB・圏外用", tot(core), "KB・ゲーム", tot(game), "KB・はじめ", tot(first), "/", tot(game1), "KB・css", len(css) // 1024, "KB")
