#!/bin/bash
# Prova sunucusunun gece işi (kart 0411, karar 0248): sitelerin prova betiklerini sırayla, aynı anda tek prova olarak
# çalıştırır; her sonucu sonuc.mjs ile karşılaştırıp sahip panelinin ucuna gönderir. Bir sitenin provası düşse de
# öteki siteler sürer. Çıktı dosyası yalnız özet satırlarını taşır (tablo adları, sayılar, özetler); müşteri verisi
# yoktur ve gönderimden sonra (iş kesilse de) silinir.
# Çalışmanın sonucu "son-calisma" dosyasındadır: "<bitiş anı, Unix saniyesi> <başarılı> <başarısız> <gönderilemeyen>".
# Sunucu denetimi onu okur; sunucu yeniden başlasa da kalır. Başarısız prova ya da gönderilemeyen sonuç varsa iş 1 ile
# biter. Kurulum aynı kilidi bekler: betikler değişirken prova çalışmaz.
set -uo pipefail
umask 077
P="${PROVA_KOKU:-/srv/altyapi/prova}"
# shellcheck disable=SC1091
. "$P/ayar"
exec 9>"$P/kilit"
flock -n 9 || { echo "süren prova var" >&2; exit 0; }
cikti=""
trap '[ -n "$cikti" ] && rm -f "$cikti"' EXIT
basarili=0 basarisiz=0 gonderilemedi=0
for betik in "$P"/siteler/*/*.sh; do
  [ -e "$betik" ] || continue
  ortam="$(basename "$(dirname "$betik")")"
  kod="$(basename "$betik" .sh)"
  cikti="$(mktemp -p "$P/gecici")"
  bas=$(date +%s%3N)
  timeout 3600 nice -n 10 bash "$betik" >"$cikti"
  cikis=$?
  sure=$(($(date +%s%3N) - bas))
  docker run --rm --read-only --cap-drop ALL --security-opt no-new-privileges:true --memory 256m \
    -v "$cikti:/g/cikti:ro" -v "$P/sonuc.mjs:/g/sonuc.mjs:ro" \
    -v "$P/gizli/prova-anahtari:/run/secrets/prova-anahtari:ro" \
    -e SAHIP_ADRESI="$SAHIP_ADRESI" "$NODE_GORUNTUSU" \
    node /g/sonuc.mjs "$ortam/$kod" "$cikis" "$sure" </dev/null
  # sonuc.mjs: 0 gönderildi ve başarılı, 2 gönderildi ve başarısız, başka her şey gönderilemedi.
  case $? in
  0) basarili=$((basarili + 1)) ;;
  2) basarisiz=$((basarisiz + 1)) ;;
  *)
    echo "$ortam/$kod: sonuç gönderilemedi" >&2
    gonderilemedi=$((gonderilemedi + 1))
    ;;
  esac
  rm -f "$cikti"
  cikti=""
done
printf '%s %s %s %s\n' "$(date -u +%s)" "$basarili" "$basarisiz" "$gonderilemedi" >"$P/son-calisma.yeni"
mv -f "$P/son-calisma.yeni" "$P/son-calisma"
[ "$basarisiz" -eq 0 ] && [ "$gonderilemedi" -eq 0 ]
