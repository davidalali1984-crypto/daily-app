"""Build the public DAILY index. Only feed metadata is processed, never reader data."""
import concurrent.futures as cf
from html.parser import HTMLParser
import calendar, datetime as dt, html, json, os, re, time, zipfile
from pathlib import Path
from urllib.parse import urljoin, urlsplit, urlunsplit, parse_qsl, urlencode
import ctranslate2, feedparser, requests, sentencepiece as spm

out = Path("output/edition.json")
old = json.loads(out.read_text()) if out.exists() else {}
now = time.time()
cache = {a["url"]:a for a in old.get("articles",[])}
MAX_AGE = 45*86400
sources = [s.split("\t") for s in Path("tools/sources.tsv").read_text().splitlines() if s.strip()]
def clean(value,limit):
    s = re.sub(r"<[^>]*>", " ", str(value or ""))
    s = " ".join(html.unescape(s).split())
    s = re.split(r" (?:The post |Cet article |L’article .+? est apparu en premier|Read more|Continue reading)",s)[0]
    return s if len(s)<=limit else s[:limit-1].rsplit(" ",1)[0].rstrip(".,")+"…"
def link(raw,base):
    if not raw:return ""
    u=urlsplit(urljoin(base,html.unescape(raw)))
    if u.scheme not in ("https","http") or not u.hostname or u.username:return ""
    query=urlencode([(k,v) for k,v in parse_qsl(u.query) if not k.startswith("utm_") and k not in ("fbclid","gclid","mc_cid","mc_eid")])
    return urlunsplit((u.scheme,u.netloc,u.path,query,""))
def photo(e,base):
    for x in e.get("media_thumbnail",[])+e.get("media_content",[])+e.get("links",[]):
        if x.get("rel") and x.get("rel")!="enclosure":continue
        if x.get("type","image").startswith("image") and x.get("medium","image")=="image":
            img=link(x.get("url") or x.get("href"),base)
            if img:return img
    m=re.search(r'<img\b[^>]*?\bsrc=["\x27]([^"\x27]+)',e.get("summary",""),re.I)
    return link(m[1],base) if m else ""
class FeedLink(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links=[]
    def handle_starttag(self,tag,attrs):
        x=dict(attrs)
        if tag=="link" and "alternate" in (x.get("rel") or "") and x.get("type") in ("application/rss+xml","application/atom+xml"):
            self.links.append(x.get("href"))
def discover(url):
    site=urlsplit(url)
    base="https://"+site.netloc+"/"
    with requests.get(base,stream=True,timeout=(4,6)) as home:
        home.raise_for_status()
        head=next(home.iter_content(192000),b"").decode("utf-8","ignore")
    scanner=FeedLink()
    scanner.feed(head)
    for href in scanner.links:
        alt=link(href,base)
        if alt and urlsplit(alt).hostname==site.hostname and alt!=url and "comment" not in alt.lower():return alt
    return ""
def read_source(row,allow_discovery=True):
    topic,lang,name,url=row
    replacements={"MacGeneration":"https://www.macg.co/news/feed","Sortir à Paris":"https://www.sortiraparis.com/rss/sortir","Bangkok Post":"https://www.bangkokpost.com/rss/data/thailand.xml","Reporterre":"https://reporterre.net/spip.php?page=backend-simple"}
    if allow_discovery:url=replacements.get(name,url)
    status={"source":name,"category":topic,"language":lang,"count":0}
    try:
        with requests.get(url,timeout=(4,9),stream=True,headers={"User-Agent":"DAILY/3.1 personal RSS reader","Accept":"application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9"}) as response:
            response.raise_for_status()
            raw=bytearray()
            for chunk in response.iter_content(65536):
                raw.extend(chunk)
                if len(raw)>6000000:break
            if re.search(br"<!ENTITY\b",raw,re.I):raise ValueError("entities")
            feed=feedparser.parse(bytes(raw),response_headers={"content-location":response.url})
        items={}
        for e in feed.entries[:60]:
            try:
                stamp=calendar.timegm(e.get("published_parsed") or e.get("updated_parsed") or ())
                if stamp<now-MAX_AGE or stamp>now+300:continue
                href=link(e.get("link"),url)
                title=clean(e.get("title"),165)
                if not href or len(title)<4:continue
                desc=clean(e.get("summary",""),215)
                image=photo(e,href)
                a={"url":href,"title":title,"description":desc if desc!=title else "","source":name,"category":topic,"date":dt.datetime.fromtimestamp(stamp,dt.timezone.utc).isoformat(),"image":image,"language":lang}
                if lang=="en":
                    a["originalTitle"]=title
                    a["originalDescription"]=a["description"]
                    last=cache.get(href,{})
                    if old.get("version")==2 and last.get("originalTitle")==title and last.get("originalDescription")==a["description"]:
                        a["title"],a["description"]=last["title"],last["description"]
                items[href]=a
            except (TypeError,ValueError,IndexError,OverflowError):continue
        found=sorted(items.values(),key=lambda x:x["date"],reverse=True)[:12]
        status["count"]=len(found)
        if not found and allow_discovery and not feed.entries:
            alt=discover(url)
            if alt:return read_source((topic,lang,name,alt),False)
        if not found:status["error"]="Aucun article récent" if feed.entries else "Format indisponible"
        return status,found
    except Exception as exc:
        if allow_discovery and isinstance(exc,requests.HTTPError) and exc.response.status_code in (404,410):
            try:
                alt=discover(url)
                if alt:return read_source((topic,lang,name,alt),False)
            except requests.RequestException:pass
        status["error"]="HTTP "+str(exc.response.status_code) if isinstance(exc,requests.HTTPError) else "Indisponible"
        return status,[]

def translate(rows):
    root=Path.home()/".cache/daily-model"
    with zipfile.ZipFile(root/"fr.zip") as z:z.extractall(root)
    model=next(root.rglob("model.bin")).parent
    sp=spm.SentencePieceProcessor(model_file=str(next(root.rglob("sentencepiece.model"))))
    tr=ctranslate2.Translator(str(model),device="cpu",compute_type="int8",intra_threads=min(4,os.cpu_count() or 2))
    todo={}
    for a in rows:
        if a["language"]!="en":continue
        for key in ["title","description"]:
            original=a["original"+key.capitalize()]
            if original and a[key]==original:todo.setdefault(original,[]).append((a,key))
    strings=sorted(todo,key=len)
    print("New texts:",len(strings),flush=True)
    for start in range(0,len(strings),32):
        batch=strings[start:start+32]
        results=tr.translate_batch(sp.encode([s.replace("’","'").replace("‘","'").replace("“",'"').replace("”",'"') for s in batch],out_type=str),beam_size=3,max_decoding_length=128,max_input_length=128,repetition_penalty=1.04)
        for src,res in zip(batch,results):
            translated="".join(res.hypotheses[0]).replace("▁"," ").replace("<unk>","").strip()
            translated=re.sub(r"\s+([,.)])",r"\1",translated)
            translated=re.sub(r"\b([ldjtmnsLcD])'\s+",r"\1’",translated)
            translated=" ".join(translated.split())
            if translated and len(translated)<max(80,len(src)*3):
                for a,key in todo[src]:a[key]=translated

with cf.ThreadPoolExecutor(max_workers=12) as pool:
    batches=list(pool.map(read_source,sources))
statuses,articles,seen=[],[],set()
for status,batch in batches:
    statuses.append(status)
    if not batch:
        batch=[a for a in cache.values() if a["source"]==status["source"] and dt.datetime.fromisoformat(a["date"]).timestamp()>now-7*86400]
        status["retained"]=len(batch)
    for a in batch:
        if a["url"] not in seen:
            articles.append(a)
            seen.add(a["url"])
active=sum(bool(s["count"]) for s in statuses)
print("Status:",active,"active,",len(articles),"articles",flush=True)
print("Unavailable:",[s["source"] for s in statuses if not s["count"]],flush=True)
if not articles or (cache and len(articles)<len(cache)*0.45):raise RuntimeError("Not replacing an edition with an incomplete refresh")
translate(articles)
articles.sort(key=lambda a:a["date"],reverse=True)
print("Translated:",sum("originalTitle" in a and a["title"]!=a["originalTitle"] for a in articles),flush=True)
print("Topics:",sorted(set(a["category"] for a in articles)),flush=True)
payload={"version":2,"generatedAt":dt.datetime.now(dt.timezone.utc).isoformat(),"sources":statuses,"articles":articles}
out.write_text(json.dumps(payload,ensure_ascii=False,separators=(",",":"))+"\n")
