#!/bin/bash
# Bekçilerin toplayıcısı (kart 0400, karar 0241). Sunucuda kökle, zamanlayıcıyla beş dakikada bir çalışır. Yalnız ham
# ölçümleri yazar; karar sahip panelindedir (sahip-paneli/bekci/). Çıktı okuma klasöründe, herkese okunur (0644): gizli
# değer ve kişisel veri taşımaz, yalnız kutu ve ağ adları, durumlar ve sayılar.
#
# Satırlar (sahip-paneli/bekci/olcumler.ts okur):
#   an <unix saniyesi>                     ölçümün başladığı an
#   kutu <ad> <durum> <sağlık>             docker ps -a; sağlık: healthy, unhealthy, starting ya da -
#   ag <ad>                                docker network ls
#   disk <yüzde>                           /srv/altyapi'nin bulunduğu diskin doluluğu (df -P)
#   bellek <toplam kB> <kullanılabilir kB> /proc/meminfo
#   yuk <1 dk> <5 dk> <15 dk> <çekirdek>   /proc/loadavg ve nproc
#   zamanlayici <ad> <enabled|...> <active|...>
#   sahip <no>                             sahip panelinin etkin yayını (/srv/altyapi/sahip/etkin)
#   hata <ortam> <proje> <toplam>          hata izleme aracında projenin bugüne kadar işlenmiş olay sayısı (kart 0440)
#   hata-sorun <ortam> <proje> <kimlik> <sayı>  projenin son 70 dakikada görülen sorunları (en çok 20), olay sayısıyla
#   eksik <bölüm>                          bölüm okunamadı (zaman aşımı ya da hata); öteki bölümler yazılır
#   sure <milisaniye>                      toplamanın süresi
#
# Her bölüm kendi süresiyle (timeout) çalışır: takılan Docker yalnız kendi satırlarını boş bırakır.
set -uo pipefail
umask 022
O="${OKUMA_KOKU:-/srv/altyapi/okuma}/bekci"
SINIR="${BEKCI_BOLUM_SN:-20}"
bas_ms="$(date +%s%3N)"
# Hata izleme aracı (kart 0440): adlar sahip-paneli/bekci/sunucu-kurallari.ts ve komutlar/gizli-bilgi.mts ile aynıdır
# (testte karşılaştırılır). Anahtar yalnız okur (projeler ve sorunlar); kutuya girdiden verilir, komut satırında yoktur.
export HATA_IZLEME_ORTAMI="${HATA_IZLEME_ORTAMI:-deneme}"
export HATA_IZLEME_KUTUSU="${HATA_IZLEME_KUTUSU:-hata-izleme-deneme}"
export HATA_IZLEME_PORTU="${HATA_IZLEME_PORTU:-8000}"
export HATA_IZLEME_ANAHTARI="${HATA_IZLEME_ANAHTARI:-/srv/altyapi/gizli/deneme/altyapi--hata-izleme/okuma_anahtari}"
# Kutunun içinde çalışan okuyucu: yalnız sayıları ve sorunun kimliğini yazar, hatanın metnini yazmaz.
export HATA_OKUYUCU='import datetime, json, re, sys, urllib.request
anahtar = sys.stdin.readline().strip()
ortam, kok = sys.argv[1], "http://127.0.0.1:%s/api/canonical/0" % sys.argv[2]
def iste(yol):
    istek = urllib.request.Request(kok + yol, headers={"Authorization": "Bearer " + anahtar})
    with urllib.request.urlopen(istek, timeout=10) as yanit:
        return json.load(yanit)
def sonraki(sayfa):
    n = sayfa.get("next")
    return n[n.index("/api/canonical/0") + len("/api/canonical/0"):] if n else None
sinir = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(minutes=70)
yol = "/projects/"
while yol:
    sayfa = iste(yol)
    for p in sayfa["results"]:
        ad = p["name"]
        if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", ad):
            continue
        print("hata", ortam, ad, int(p["digested_event_count"]))
        s_yol, n = "/issues/?project=%d&sort=last_seen&order=desc" % p["id"], 0
        while s_yol:
            ss = iste(s_yol)
            s_yol = sonraki(ss)
            for s in ss["results"]:
                if n >= 20 or datetime.datetime.fromisoformat(s["last_seen"].replace("Z", "+00:00")) < sinir:
                    s_yol = None
                    break
                print("hata-sorun", ortam, ad, s["id"], int(s["digested_event_count"]))
                n += 1
    yol = sonraki(sayfa)
'
g="$(mktemp)"
trap 'rm -f "$g"' EXIT

bolum() {
  # bolum <ad> <komut...>: komutun çıktısı satır satır yazılır; hata ya da zaman aşımında "eksik <ad>".
  local ad="$1" cikti
  shift
  if cikti="$(timeout "$SINIR" "$@" </dev/null 2>/dev/null)"; then
    [ -z "$cikti" ] || printf '%s\n' "$cikti"
  else
    echo "eksik $ad"
  fi
}

kutular() {
  docker ps -a --format '{{.Names}}	{{.State}}	{{.Status}}' | awk -F '\t' '{
    s = "-"
    if ($3 ~ /\(unhealthy\)/) s = "unhealthy"
    else if ($3 ~ /\(healthy\)/) s = "healthy"
    else if ($3 ~ /health: starting/) s = "starting"
    print "kutu", $1, $2, s
  }'
}
aglar() { docker network ls --format '{{.Name}}' | sed 's/^/ag /'; }
disk() {
  local y
  y="$(df -P /srv/altyapi | awk 'END { print $5 }')"
  [[ "$y" =~ ^[0-9]+%$ ]] && echo "disk ${y%\%}"
}
bellek() { awk '/^MemTotal:/ { t = $2 } /^MemAvailable:/ { a = $2 } END { if (t && a) print "bellek", t, a; else exit 1 }' /proc/meminfo; }
yuk() {
  local y
  read -r y1 y5 y15 _ </proc/loadavg && y="$(nproc)" && echo "yuk $y1 $y5 $y15 $y"
}
sahip() {
  local n
  n="$(cat "${SAHIP_KOKU:-/srv/altyapi/sahip}/etkin")" && [[ "$n" =~ ^[1-9][0-9]*$ ]] && echo "sahip $n"
}
hata() {
  [ -s "$HATA_IZLEME_ANAHTARI" ] || return 1
  { cat "$HATA_IZLEME_ANAHTARI"; echo; } |
    docker exec -i "$HATA_IZLEME_KUTUSU" python -c "$HATA_OKUYUCU" "$HATA_IZLEME_ORTAMI" "$HATA_IZLEME_PORTU"
}
zamanlayicilar() {
  local z
  for z in altyapi-yedek.timer altyapi-bekci.timer; do
    echo "zamanlayici $z $(systemctl is-enabled "$z" 2>/dev/null || true) $(systemctl is-active "$z" 2>/dev/null || true)"
  done
}

{
  echo "an $((bas_ms / 1000))"
  bolum kutular bash -c "$(declare -f kutular); kutular"
  bolum aglar bash -c "$(declare -f aglar); aglar"
  bolum disk bash -c "$(declare -f disk); disk"
  bolum bellek bash -c "$(declare -f bellek); bellek"
  bolum yuk bash -c "$(declare -f yuk); yuk"
  bolum zamanlayicilar bash -c "$(declare -f zamanlayicilar); zamanlayicilar"
  bolum sahip bash -c "$(declare -f sahip); sahip"
  bolum hata bash -c "$(declare -f hata); hata"
  echo "sure $(($(date +%s%3N) - bas_ms))"
} >"$g"

install -d -m 0755 "$O"
install -m 0644 "$g" "$O/.olcumler.txt.yeni" && mv -f "$O/.olcumler.txt.yeni" "$O/olcumler.txt"
