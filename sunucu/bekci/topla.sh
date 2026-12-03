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
#   eksik <bölüm>                          bölüm okunamadı (zaman aşımı ya da hata); öteki bölümler yazılır
#   sure <milisaniye>                      toplamanın süresi
#
# Her bölüm kendi süresiyle (timeout) çalışır: takılan Docker yalnız kendi satırlarını boş bırakır.
set -uo pipefail
umask 022
O="${OKUMA_KOKU:-/srv/altyapi/okuma}/bekci"
SINIR="${BEKCI_BOLUM_SN:-20}"
bas_ms="$(date +%s%3N)"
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
  echo "sure $(($(date +%s%3N) - bas_ms))"
} >"$g"

install -d -m 0755 "$O"
install -m 0644 "$g" "$O/.olcumler.txt.yeni" && mv -f "$O/.olcumler.txt.yeni" "$O/olcumler.txt"
