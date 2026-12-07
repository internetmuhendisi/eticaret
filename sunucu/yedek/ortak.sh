# Yedek betiklerinin ortak parçası (kart 0024, karar 0037). gece.sh ve komutlar/yedek.mts'in sunucuda
# çalıştırdığı betikler bunu okur. Değer taşımaz: depo anahtarı gizli bilgi klasöründeki rclone
# ayarındadır (0400, kök), kutuya salt okunur bağlanır ve komut satırında görünmez.
K="${YEDEK_KOKU:-/srv/altyapi/yedek}"
G="${GIZLI_KOKU:-/srv/altyapi/gizli}"
D="${DOSYA_KOKU:-/srv/altyapi/dosyalar}"
# Gizli kopyanın kalıpları bu köke göredir (kart 0444, karar 0259; komutlar/sunucudaki-bilgiler.mts).
A="${ALTYAPI_KOKU:-/srv/altyapi}"
# Gizli kopyanın depodaki klasörü: iki tireli ad hiçbir sitenin kod adı olamaz.
GIZLI_KOPYA_ADI="altyapi--gizli-kopya"
# shellcheck disable=SC1091
. "$K/ayar"

# Okunan depo (kart 0380, karar 0226): geri yükleme ve prova DEPO_KAYNAGI=ikinci ile ikinci kopyadan (R2) okur. Yazan
# işler (gece yedeği) her zaman asıl depoya yazar; ikinci kopya asıldan kopyalanır.
case "${DEPO_KAYNAGI:-asil}" in
asil) OKU="depo:$KOVA" ;;
ikinci)
  if [ -z "${IKINCI_KOVA:-}" ]; then
    echo "ikinci depo kurulu değil" >&2
    exit 1
  fi
  OKU="ikinci:$IKINCI_KOVA"
  ;;
*)
  echo "bilinmeyen depo: ${DEPO_KAYNAGI}" >&2
  exit 1
  ;;
esac

# Sitenin veritabanına yönetici olarak bağlanan oturumun ayarı (karar 0053); komutlar/site-ust-bilgi.mts'teki
# guvenliOturumAyari ile aynıdır (testte).
GUVENLI_OTURUM='-c search_path=pg_catalog -c role=none -c local_preload_libraries='

# Veritabanının düzen özeti (kart 0363, karar 0240): pg_dump -s yönetici olarak, güvenli oturumla (pg_dump sitenin
# kodunu çalıştırmaz, kart 0068). Her dökümde değişen "\restrict" satırları atılır. Anlık görüntü verilirse o anki
# düzen okunur. sema_ozeti <kutu> <veritabanı> [anlık görüntü]; döküm alınamazsa hata döner.
sema_ozeti() {
  local dokum
  dokum="$(docker exec -e PGOPTIONS="$GUVENLI_OTURUM" "$1" pg_dump -U postgres -s --no-owner --no-acl ${3:+"--snapshot=$3"} -d "$2" </dev/null)" || return 1
  printf '%s\n' "$dokum" | grep -v -E '^.(un)?restrict' | sha256sum | cut -d' ' -f1
}

# rc <ortam> <rclone argümanları>. RC_BAGLA verilirse o klasör kutuya bağlanır.
rc() {
  local ortam="$1"
  shift
  docker run --rm --read-only --cap-drop ALL --security-opt no-new-privileges:true --tmpfs /tmp \
    ${RC_BAGLA:+-v "$RC_BAGLA"} \
    -v "$G/$ortam/altyapi--yedek-deposu/rclone.conf:/run/secrets/rclone.conf:ro" \
    "$RCLONE_GORUNTUSU" --config /run/secrets/rclone.conf --cache-dir /tmp "$@" </dev/null
}

# kayit <ortam> <site> <tür> <sonuç> <sebep> <dosya> <boyut>. Sebepler sabit sözcüklerdir, kayıtta
# gizli bilgi ya da müşteri verisi yoktur.
# Sahip panelinin okuma kopyası (kart 0399, karar 0239): yedek klasörü yalnız köke açık kalır; kaydın 0644 kopyası
# okuma klasörüne konur, sahip panelinin kutusu orayı salt okunur bağlar. Kayıt gizli değer taşımaz (kayittaYedekSizintisi).
O="${OKUMA_KOKU:-/srv/altyapi/okuma}"
okuma_kopyasi() {
  [ -f "$K/kayit.jsonl" ] || return 0
  install -d -m 0755 "$O" &&
    install -m 0644 "$K/kayit.jsonl" "$O/.yedek-kaydi.jsonl.yeni" &&
    mv -f "$O/.yedek-kaydi.jsonl.yeni" "$O/yedek-kaydi.jsonl"
}

kayit() {
  printf '{"zaman":"%s","ortam":"%s","site":"%s","tur":"%s","sonuc":"%s","sebep":"%s","dosya":"%s","boyut":%s}\n' \
    "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$@" >>"$K/kayit.jsonl"
}

# Depodaki dosya kopyaları (kart 0093, karar 0207): her dosya depoda "<ad>.<YYYYMMDDTHHMMSSZ>.age" adıyla bir ya
# da birkaç kez durur. Çıktı satır başına "<ad> <en yeni kopyanın zamanı>". Liste okunamazsa hata döner.
depodaki_dosyalar() {
  local liste
  liste="$(rc "$1" lsf -R --files-only --include 'dosyalar/**' "$OKU/$1/$2")" || return 1
  printf '%s\n' "$liste" | awk '
    { sub(/^dosyalar\//, "") }
    match($0, /\.[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]T[0-9][0-9][0-9][0-9][0-9][0-9]Z\.age$/) {
      ad = substr($0, 1, RSTART - 1); z = substr($0, RSTART + 1, 16)
      if (z > en[ad]) en[ad] = z
    }
    END { for (ad in en) print ad, en[ad] }' | sort
}

# Sitenin dosya adı biçimi: kaydın kimliği ve türün uzantısı (karar 0058). Geçici adlar (.yaziliyor) dışarıda kalır.
DOSYA_ADI='^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[a-z0-9]+$'

# Sitenin klasöründeki bir dosyayı okur (kart 0093, karar 0207). Site kendi klasörüne yazabilir: kök onun bıraktığı
# bağı ya da özel dosyayı izlerse başka sitenin dosyasını yedeğe sokabilir, diski doldurabilir, gece işini takabilir.
# Okuma sitenin kendi kullanıcısıyla (klasörün sahibi), bağı izlemeden, en çok 16 MB ve iki dakikayla yapılır;
# dosya sınırları (cekirdek/kayitlar/dosya.ts) bunun altındadır. Okunamazsa hata döner.
site_dosyasi_oku() {
  local sahip="$1" yol="$2"
  [[ "$sahip" =~ ^[1-9][0-9]*$ ]] || return 1
  timeout 120 setpriv --reuid="$sahip" --regid="$sahip" --clear-groups -- \
    dd if="$yol" iflag=nofollow bs=1M count=16 status=none
}
