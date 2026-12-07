#!/bin/bash
# Sitelerin veritabanı ve dosya yedeği (kart 0024, karar 0037; dosyalar kart 0093, karar 0207). Sunucuda çalışır, kökle.
#
#   gece.sh                         bütün siteler, süresi dolanları temizler (zamanlayıcı)
#   gece.sh <ortam> <kod> <tür>     tek site (elle, geri yükleme öncesi)
#   gece.sh --temizle <ortam> <kod> tek sitenin süresi dolanlarını temizler
#   gece.sh --dosya <ortam> <kod>   tek sitenin dosyalarını yedekler (elle)
#   gece.sh --ikinci <ortam> <kod>  tek sitenin depodaki klasörünü ikinci depoya kopyalar (elle, kart 0380)
#   gece.sh --gizli <ortam>         ortamın gizli kopyasını alır ve ikinci depoya kopyalar (elle, kart 0444)
#
# Yedek sitenin kendi açık anahtarıyla şifrelenir; açma anahtarı sunucuda yoktur. Dosya süresi
# dolana kadar depoda silme kilidiyle durur. Hiçbir site atlanmaz: anahtarı olmayan veritabanı
# başarısız sayılır, ortamlar çalışan veritabanı kutularından bulunur. Her sonuç kayda yazılır. Bir
# yedek başarısızsa çıkış kodu 1'dir.
set -uo pipefail
umask 077
# shellcheck disable=SC1091
. "$(dirname "$(readlink -f "$0")")/ortak.sh"
# Her çıkışta (başarılı, başarısız, kilitsiz) kaydın okuma kopyası yenilenir (kart 0399); kopyalanamazsa iş düşmez.
trap 'okuma_kopyasi 2>/dev/null || true' EXIT

exec 9>"$K/.kilit"
if ! flock -w "${YEDEK_KILIT_SN:-3600}" 9; then
  kayit "-" "-" "gece" "basarisiz" "kilit-alinamadi" "" 0
  echo "yedek kilidi alınamadı" >&2
  exit 1
fi

# Kayıt büyümesin: son 2000 satır kalır. Onay bekleyen temizlik hataları ve onaylar silinmez.
if [ -f "$K/kayit.jsonl" ] && [ "$(wc -l <"$K/kayit.jsonl")" -gt 3000 ]; then
  toplam="$(wc -l <"$K/kayit.jsonl")"
  awk -v bas="$((toplam - 2000))" 'NR > bas || /"tur":"temizlik-onay"/ || (/"tur":"temizlik"/ && /"sonuc":"basarisiz"/)' \
    "$K/kayit.jsonl" >"$K/kayit.jsonl.yeni" && mv -f "$K/kayit.jsonl.yeni" "$K/kayit.jsonl"
fi

# Site bilgisi: açık anahtar, kilit süresi (saniye), temizlik payı (saniye). Bozuk satır kullanılmaz:
# boş bir süre "her şeyi sil" anlamına gelirdi.
bilgiyi_oku() {
  local dosya="$K/siteler/$1/$2"
  # Gizli kopyanın bilgisi ortamdan bağımsızdır (kart 0444, karar 0259).
  [ "$2" != "$GIZLI_KOPYA_ADI" ] || dosya="$K/gizli-kopya"
  read -r acik saklama marj <"$dosya" || return 1
  [[ "$acik" =~ ^age1[0-9a-z]{58}$ && "$saklama" =~ ^[1-9][0-9]*$ && "${marj:-}" =~ ^[0-9]+$ ]]
}

# Veritabanının adı: sitenin site_<kod>, sahip panelinin (kart 0398) sahip_paneli.
veritabani_adi() {
  if [ "$1" = "altyapi--sahip" ]; then echo sahip_paneli; else echo "site_${1//-/_}"; fi
}

# Yedeğin anlık özeti (kart 0363, karar 0240): yedekle aynı anlık görüntüden düzen ve tablo özeti. Prova yedeği bununla
# karşılaştırır; yedekten sonra canlıya yazılan satır fark sayılmaz. Tablo özeti sitenin kendi kullanıcısıyla, yedeğin
# görüntüsünde (karar 0206; kullanıcının adı veritabanınınkiyle aynıdır). anlik_ozet <ortam> <veritabanı> <görüntü>
anlik_ozet() {
  local kutu="veritabani-$1" sema
  sema="$(sema_ozeti "$kutu" "$2" "$3")" || return 1
  printf 'ANLIK sema %s\n' "$sema"
  {
    printf '%s\n' '\set ON_ERROR_STOP on' 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;' "SET TRANSACTION SNAPSHOT '$3';"
    cat "$K/ozet.sql"
    printf '%s\n' 'COMMIT;'
  } | docker exec -i "$kutu" psql -U "$2" -d "$2" -At -q -f - | sed 's/^/ANLIK tablo /'
}

# Yüklenen dosyanın kilidi ve boyut denetimi: yukle <ortam> <yerel klasör> <dosya> <depodaki yol> <bitiş>.
yukle() {
  local ortam="$1" klasor="$2" ad="$3" hedef="$4" bitis="$5" boyut uzak
  boyut="$(stat -c %s "$klasor/$ad")" || return 1
  RC_BAGLA="$klasor:/veri:ro" rc "$ortam" copyto "/veri/$ad" "$hedef" \
    --s3-no-check-bucket --s3-object-lock-mode COMPLIANCE --s3-object-lock-retain-until-date "$bitis" || return 1
  uzak="$(rc "$ortam" lsf --format s "$hedef")" || return 2
  [ "$uzak" = "$boyut" ] || return 2
}

yedekle() {
  local ortam="$1" kod="$2" tur="$3" acik saklama marj
  local db
  db="$(veritabani_adi "$kod")"
  if ! bilgiyi_oku "$ortam" "$kod" 2>/dev/null; then
    kayit "$ortam" "$kod" "$tur" "basarisiz" "anahtar-yok" "" 0
    echo "HATA $ortam/$kod: anahtar bilgisi yok" >&2
    return 1
  fi
  local ad g boyut bitis sebep="" goruntu="" sonuc
  # Dosya adı türü taşır: geri yüklemeyi seçen kişi bozuk hâlin yedeğini gece yedeğinden ayırsın.
  ad="$(date -u +%Y%m%dT%H%M%SZ)-$tur.dump.age"
  g="$(mktemp -d -p "$K/gecici")"
  # Anlık görüntü (kart 0363, karar 0240): yönetici oturumu salt okunur bir işlem açar ve görüntüsünü dışa verir; döküm
  # ve özet aynı görüntüyü okur, işlem ikisi bitince kapanır. Oturum yalnız görüntüyü açar, sitenin kodunu çalıştırmaz.
  coproc ANLIK { docker exec -i -e PGOPTIONS="$GUVENLI_OTURUM" "veritabani-$ortam" psql -U postgres -d "$db" -At -q -v ON_ERROR_STOP=1 2>/dev/null; }
  # Oturum hemen kapanırsa bash dizinin yerini boşaltır: o zaman görüntü yoktur, yedek başarısızdır.
  local giris="${ANLIK[1]:-}" cikis="${ANLIK[0]:-}" anlik_pid="${ANLIK_PID:-}"
  if [ -n "$giris" ] && [ -n "$cikis" ]; then
    # Oturum erken kapanırsa yazmak betiği SIGPIPE ile düşürmesin: sonuç görüntüden anlaşılır.
    trap '' PIPE
    printf '%s\n' 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;' 'SELECT pg_export_snapshot();' >&"$giris" 2>/dev/null
    trap - PIPE
    read -r -t 60 goruntu <&"$cikis" || goruntu=""
  fi
  # age boş girdiyi de şifreler; dökümün başı bu yüzden şifrelemeden önce ölçülür (PGDMP imzası).
  # Site kullanıcısı veritabanının ayarıyla yönetici oturumunu değiştiremesin (karar 0053).
  if ! [[ "$goruntu" =~ ^[0-9A-F]+-[0-9A-F]+(-[0-9]+)?$ ]]; then
    sebep="goruntu-alinamadi"
  elif ! docker exec -e PGOPTIONS='-c search_path=pg_catalog -c role=none -c local_preload_libraries=' "veritabani-$ortam" pg_dump -U postgres -Fc --snapshot="$goruntu" -d "$db" </dev/null |
    {
      dd bs=5 count=1 iflag=fullblock of="$g/bas" status=none
      cat "$g/bas" -
    } | age -r "$acik" >"$g/$ad"; then
    sebep="dokum-alinamadi"
  elif [ "$(cat "$g/bas" 2>/dev/null)" != "PGDMP" ]; then
    sebep="dokum-bos"
  elif ! boyut="$(stat -c %s "$g/$ad")" || [ "$boyut" -eq 0 ]; then
    sebep="dokum-bos"
  elif ! anlik_ozet "$ortam" "$db" "$goruntu" >"$g/ozet" || ! grep -q '^ANLIK sema [0-9a-f]\{64\}$' "$g/ozet" || ! grep -q '^ANLIK tablo ' "$g/ozet"; then
    sebep="ozet-alinamadi"
  fi
  if [ -n "$giris" ] && [ -n "$cikis" ]; then
    trap '' PIPE
    printf '%s\n' 'COMMIT;' >&"$giris" 2>/dev/null
    trap - PIPE
    { exec {giris}>&- {cikis}<&-; } 2>/dev/null || true
  fi
  [ -z "$anlik_pid" ] || wait "$anlik_pid" 2>/dev/null
  if [ -z "$sebep" ]; then
    bitis="$(date -u -d "+$saklama seconds" +%Y-%m-%dT%H:%M:%SZ)"
    if ! age -r "$acik" <"$g/ozet" >"$g/ozet.age"; then
      sebep="ozet-alinamadi"
    else
      yukle "$ortam" "$g" "$ad" "depo:$KOVA/$ortam/$kod/$ad" "$bitis"
      sonuc=$?
      if [ "$sonuc" = 1 ]; then
        sebep="yuklenemedi"
      elif [ "$sonuc" != 0 ]; then
        sebep="boyut-tutmadi"
      else
        # Özet yedeğin adıyla "ozetler/" altında, aynı kilitle (karar 0240).
        mv "$g/ozet.age" "$g/ozet-$ad"
        yukle "$ortam" "$g" "ozet-$ad" "depo:$KOVA/$ortam/$kod/ozetler/$ad" "$bitis"
        sonuc=$?
        if [ "$sonuc" = 1 ]; then
          sebep="ozet-yuklenemedi"
        elif [ "$sonuc" != 0 ]; then
          sebep="ozet-boyut-tutmadi"
        fi
      fi
    fi
  fi
  rm -rf "$g"
  if [ -n "$sebep" ]; then
    kayit "$ortam" "$kod" "$tur" "basarisiz" "$sebep" "$ad" 0
    echo "HATA $ortam/$kod: $sebep" >&2
    return 1
  fi
  kayit "$ortam" "$kod" "$tur" "basarili" "" "$ad" "$boyut"
  echo "yedeklendi $ortam/$kod $ad $boyut"
}

# Süresi dolan yedekler silinir. Kilitli bir yedeğin üstündeki silme işareti de burada kalkar ve
# komut hata döner: birisi süresi dolmamış yedeği silmeye çalışmış olabilir, kayda yazılır. Süresi
# dolmamış yedek görünmüyorsa süresi dolanlar işaretlenmez: en yeni yedek silinmesin. Kovada kova
# yokken yükleme hata verir, kilitsiz yeni kova açılmaz (--s3-no-check-bucket).
temizle() {
  local ortam="$1" kod="$2" acik saklama marj sinir genc
  if ! bilgiyi_oku "$ortam" "$kod" 2>/dev/null; then
    kayit "$ortam" "$kod" "temizlik" "basarisiz" "site-bilgisi-bozuk" "" 0
    return 1
  fi
  sinir="$((saklama + marj))s"
  if ! genc="$(rc "$ortam" lsf --files-only --max-age "$sinir" "depo:$KOVA/$ortam/$kod")"; then
    kayit "$ortam" "$kod" "temizlik" "basarisiz" "liste-okunamadi" "" 0
    return 1
  fi
  # Görünen yeni yedek yoksa hepsi silme işareti altında olabilir: yeni silme yapılmaz, işaretler
  # kaldırılır, kilitli yedek geri gelir. Kilidi dolmuş işaretli sürüm bu adımda kalıcı silinir.
  if [ -z "$genc" ]; then
    rc "$ortam" backend cleanup-hidden "depo:$KOVA/$ortam/$kod" || true
    kayit "$ortam" "$kod" "temizlik" "basarisiz" "yeni-yedek-yok" "" 0
    return 1
  fi
  # Yalnız veritabanı yedekleri ve özetleri (karar 0240): dosya kopyalarının temizliği dosya yedeği başarılı olunca
  # yapılır. Özet yedeğiyle aynı anda, aynı kilitle yüklenir; aynı yaşta silinir. Özeti olmayan eski sitede klasör yoktur.
  local klasorler
  if ! klasorler="$(rc "$ortam" lsf --dirs-only "depo:$KOVA/$ortam/$kod")"; then
    kayit "$ortam" "$kod" "temizlik" "basarisiz" "liste-okunamadi" "" 0
    return 1
  fi
  if ! rc "$ortam" delete --max-depth 1 --min-age "$sinir" "depo:$KOVA/$ortam/$kod" ||
    { grep -qx 'ozetler/' <<<"$klasorler" && ! rc "$ortam" delete --min-age "$sinir" "depo:$KOVA/$ortam/$kod/ozetler"; } ||
    ! rc "$ortam" backend cleanup-hidden "depo:$KOVA/$ortam/$kod"; then
    kayit "$ortam" "$kod" "temizlik" "basarisiz" "temizlik-yarim" "" 0
    return 1
  fi
  kayit "$ortam" "$kod" "temizlik" "basarili" "" "" 0
}

# Dosyalar (kart 0093, karar 0207). Dosya sonradan değişmez (adı kaydın kimliğidir): her dosya depoya bir kez,
# sitenin açık anahtarıyla şifrelenip "<ad>.<zaman>.age" adıyla ve saklama süresi kadar silme kilidiyle gider.
# Kilidi bitmeye yaklaşan (yaşı saklama süresinden "yenileme payı" kadar eksik) dosyanın yeni bir kopyası
# gönderilir: diskte duran her dosyanın kilitli bir kopyası hep vardır. Silinmiş işaretli dosya diskte kaldıkça
# yedeklenir; site onu saklama süresinden uzun bekletip siler (dosyaTemizligiAyari.kaliciSilmeGun).
# Gönderim parti parti yapılır: geçici klasör bütün dosyaların şifreli kopyasını birden tutmaz.
PARTI_SINIRI="${DOSYA_PARTI_SINIRI:-536870912}"

dosya_yedekle() {
  local ortam="$1" kod="$2" acik saklama marj
  local klasor="$D/$ortam/$kod"
  if ! bilgiyi_oku "$ortam" "$kod" 2>/dev/null; then
    kayit "$ortam" "$kod" "dosya" "basarisiz" "anahtar-yok" "" 0
    echo "HATA $ortam/$kod: anahtar bilgisi yok" >&2
    return 1
  fi
  if [ ! -d "$klasor" ]; then
    kayit "$ortam" "$kod" "dosya" "basarisiz" "klasor-yok" "" 0
    echo "HATA $ortam/$kod: dosya klasörü yok" >&2
    return 1
  fi
  local g zaman bitis pay sinir uzak ad sahip sebep="" sayi=0 toplam=0 parti=0 boyut
  local -A en=()
  g="$(mktemp -d -p "$K/gecici")"
  mkdir "$g/parti"
  zaman="$(date -u +%Y%m%dT%H%M%SZ)"
  bitis="$(date -u -d "+$saklama seconds" +%Y-%m-%dT%H:%M:%SZ)"
  pay=$((saklama / 2 < 604800 ? saklama / 2 : 604800))
  sinir="$(date -u -d "-$((saklama - pay)) seconds" +%Y%m%dT%H%M%SZ)"
  gonder() {
    [ "$parti" -gt 0 ] || return 0
    RC_BAGLA="$g/parti:/veri:ro" rc "$ortam" copy /veri "depo:$KOVA/$ortam/$kod/dosyalar" \
      --s3-no-check-bucket --s3-object-lock-mode COMPLIANCE --s3-object-lock-retain-until-date "$bitis" || return 1
    find "$g/parti" -type f -printf '%s;%f\n' >>"$g/gonderilen"
    find "$g/parti" -type f -delete
    parti=0
  }
  # Adlar NUL ile ayrılır: satır sonu taşıyan bir ad iki ada bölünmez. Yalnız düz dosyalar; bağ ve özel dosya yok.
  sahip="$(stat -c %u "$klasor")"
  if ! uzak="$(depodaki_dosyalar "$ortam" "$kod")"; then
    sebep="liste-okunamadi"
  elif ! find "$klasor" -maxdepth 1 -type f -printf '%f\0' >"$g/yerel"; then
    sebep="klasor-okunamadi"
  else
    while read -r ad z; do [ -n "$ad" ] && en["$ad"]="$z"; done <<<"$uzak"
    while IFS= read -r -d '' ad; do
      [[ "$ad" =~ $DOSYA_ADI ]] || continue
      # Kopyası var ve kilidi daha uzun sürecekse gönderilmez.
      if [ -n "${en[$ad]:-}" ] && [[ "${en[$ad]}" > "$sinir" ]]; then continue; fi
      if ! site_dosyasi_oku "$sahip" "$klasor/$ad" | age -r "$acik" >"$g/parti/$ad.$zaman.age"; then
        sebep="okunamadi"
        break
      fi
      boyut="$(stat -c %s "$g/parti/$ad.$zaman.age")"
      sayi=$((sayi + 1))
      toplam=$((toplam + boyut))
      parti=$((parti + boyut))
      if [ "$parti" -ge "$PARTI_SINIRI" ] && ! gonder; then
        sebep="yuklenemedi"
        break
      fi
    done <"$g/yerel"
    if [ -z "$sebep" ] && ! gonder; then sebep="yuklenemedi"; fi
    # Bu çalışmada gönderilen her kopya depoda aynı boyutla durmalı.
    if [ -z "$sebep" ] && [ "$sayi" -gt 0 ]; then
      if ! uzak="$(rc "$ortam" lsf --files-only --format sp --include "*.$zaman.age" "depo:$KOVA/$ortam/$kod/dosyalar")" ||
        [ "$(printf '%s\n' "$uzak" | sort)" != "$(sort "$g/gonderilen")" ]; then
        sebep="boyut-tutmadi"
      fi
    fi
  fi
  rm -rf "$g"
  if [ -n "$sebep" ]; then
    kayit "$ortam" "$kod" "dosya" "basarisiz" "$sebep" "" 0
    echo "HATA $ortam/$kod dosyalar: $sebep" >&2
    return 1
  fi
  kayit "$ortam" "$kod" "dosya" "basarili" "" "$sayi" "$toplam"
  echo "dosyalar yedeklendi $ortam/$kod $sayi $toplam"
}

# Süresi dolan dosya kopyaları silinir; yalnız o gece dosya yedeği başarılıysa çalışır. Bir kopya saklama süresi ve
# payı geçince silinir, şu iki durum dışında: dosya diskte duruyorsa en yeni kopyası hiç silinmez; diskte yoksa en yeni
# kopyası depodaki en eski veritabanı yedeğinden yeniyse silinmez (o yedek dosyayı gösteriyor olabilir; dosya yedeği
# uzun süre başarısız kaldıysa kopyası eskimiş olabilir). Silme işareti veritabanı yedeklerindeki gibi kaldırılır ve
# hata kayda yazılır (aynı onayla kapanır).
dosya_temizle() {
  local ortam="$1" kod="$2" acik saklama marj liste dumplar g sinir en_eski silinen
  local klasor="$D/$ortam/$kod"
  if ! bilgiyi_oku "$ortam" "$kod" 2>/dev/null; then
    kayit "$ortam" "$kod" "temizlik" "basarisiz" "site-bilgisi-bozuk" "dosyalar" 0
    return 1
  fi
  if ! liste="$(rc "$ortam" lsf -R --files-only --include 'dosyalar/**' "depo:$KOVA/$ortam/$kod")" ||
    ! dumplar="$(rc "$ortam" lsf --files-only "depo:$KOVA/$ortam/$kod")"; then
    kayit "$ortam" "$kod" "temizlik" "basarisiz" "liste-okunamadi" "dosyalar" 0
    return 1
  fi
  # Hiç kopya yoksa (dosyasız site) silinecek bir şey de yoktur.
  [ -n "$liste" ] || return 0
  g="$(mktemp -d -p "$K/gecici")"
  sinir="$(date -u -d "-$((saklama + marj)) seconds" +%Y%m%dT%H%M%SZ)"
  en_eski="$(printf '%s\n' "$dumplar" | grep -oE '^[0-9]{8}T[0-9]{6}Z' | sort | head -1 || true)"
  find "$klasor" -maxdepth 1 -type f -printf '%f\n' 2>/dev/null >"$g/diskte" || true
  printf '%s\n' "$liste" | awk -v sinir="$sinir" -v en_eski="$en_eski" -v diskte="$g/diskte" '
    BEGIN { while ((getline d < diskte) > 0) var[d] = 1 }
    { yol = $0; sub(/^dosyalar\//, "") }
    match($0, /\.[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]T[0-9][0-9][0-9][0-9][0-9][0-9]Z\.age$/) {
      ad = substr($0, 1, RSTART - 1); z = substr($0, RSTART + 1, 16)
      n++; adi[n] = ad; zamani[n] = z; kopya[n] = $0
      if (z > en[ad]) en[ad] = z
    }
    END {
      for (i = 1; i <= n; i++) {
        ad = adi[i]; z = zamani[i]
        if (z >= sinir) continue
        if (z == en[ad] && (ad in var || z >= en_eski)) continue
        print kopya[i]
      }
    }' >"$g/sil"
  if [ -s "$g/sil" ] && ! RC_BAGLA="$g:/g:ro" rc "$ortam" delete "depo:$KOVA/$ortam/$kod/dosyalar" --files-from /g/sil ||
    ! rc "$ortam" backend cleanup-hidden "depo:$KOVA/$ortam/$kod/dosyalar"; then
    rm -rf "$g"
    kayit "$ortam" "$kod" "temizlik" "basarisiz" "temizlik-yarim" "dosyalar" 0
    return 1
  fi
  silinen="$(wc -l <"$g/sil")"
  rm -rf "$g"
  kayit "$ortam" "$kod" "temizlik" "basarili" "" "dosyalar" "$silinen"
}

# İkinci kopya (kart 0380, karar 0226): sitenin asıl depodaki klasörü (veritabanı yedekleri ve dosya kopyaları, şifreli)
# olduğu gibi ikinci depoya (Cloudflare R2, AB yetki alanı) kopyalanır; orada olmayanlar gider. Kilit ve silme ikinci
# kovanın kurallarıdır (30 gün kilit, 31 günde silinir): nesne kilidi başlığı gönderilmez, R2 desteklemez. Sonra
# asıldaki her dosyanın ikinci depoda aynı boyut ve özetle durduğu ölçülür. Asıl yedek başarısız olsa da çalışır:
# depoda olan son hâl ikinci depoya da gitsin.
ikinci_kopyala() {
  local ortam="$1" kod="$2" sebep="" sayi=0 boyut=0 olcu
  if [ -z "${IKINCI_KOVA:-}" ]; then
    sebep="ikinci-depo-yok"
  elif ! rc "$ortam" copy "depo:$KOVA/$ortam/$kod" "ikinci:$IKINCI_KOVA/$ortam/$kod" --s3-no-check-bucket; then
    sebep="kopyalanamadi"
  elif ! rc "$ortam" check --one-way "depo:$KOVA/$ortam/$kod" "ikinci:$IKINCI_KOVA/$ortam/$kod" >/dev/null 2>&1; then
    sebep="tutmadi"
  elif ! olcu="$(rc "$ortam" size --json "ikinci:$IKINCI_KOVA/$ortam/$kod")"; then
    sebep="olculemedi"
  else
    sayi="$(printf '%s' "$olcu" | sed -n 's/.*"count":\([0-9]*\).*/\1/p')"
    boyut="$(printf '%s' "$olcu" | sed -n 's/.*"bytes":\([0-9]*\).*/\1/p')"
    [[ "$sayi" =~ ^[0-9]+$ && "$boyut" =~ ^[0-9]+$ ]] || sebep="olculemedi"
  fi
  if [ -n "$sebep" ]; then
    kayit "$ortam" "$kod" "ikinci" "basarisiz" "$sebep" "" 0
    echo "HATA $ortam/$kod ikinci kopya: $sebep" >&2
    return 1
  fi
  kayit "$ortam" "$kod" "ikinci" "basarili" "" "$sayi" "$boyut"
  echo "ikinci kopya $ortam/$kod $sayi $boyut"
}

# Gizli kopya (kart 0444, karar 0259): sunucuda tek kopyası olan, yeniden üretilemeyen bilgiler (iki aşamalı giriş
# anahtarları, sahip panelinin ana anahtarı, dışarıdan gelen anahtarlar, yayın ve güncelleme kayıtları) ortam başına tek
# pakette toplanır, gizli kopyanın kendi açık anahtarıyla şifrelenir (açma anahtarı sunucuda yoktur) ve depoya silme
# kilidiyle gider. Dosyalar "$K/gizli-kopya.<ortam>.liste" kalıplarından (sunucudaki-bilgiler.mts) seçilir; yalnız düz
# dosyalar, bağ izlenmez. Hiç dosya bulunmazsa başarısızdır: boş paket "kopya var" gibi görünmesin.
gizli_kopyala() {
  local ortam="$1" kod="$GIZLI_KOPYA_ADI" acik saklama marj liste="$K/gizli-kopya.$1.liste"
  local g ad bitis sebep="" boyut=0 sayi=0 sonuc
  if ! bilgiyi_oku "$ortam" "$kod" 2>/dev/null; then
    kayit "$ortam" "$kod" "gizli" "basarisiz" "anahtar-yok" "" 0
    echo "HATA $ortam gizli kopya: anahtar bilgisi yok" >&2
    return 1
  fi
  if [ ! -f "$liste" ]; then
    kayit "$ortam" "$kod" "gizli" "basarisiz" "liste-yok" "" 0
    echo "HATA $ortam gizli kopya: liste yok" >&2
    return 1
  fi
  g="$(mktemp -d -p "$K/gecici")"
  ad="$(date -u +%Y%m%dT%H%M%SZ).tar.age"
  bitis="$(date -u -d "+$saklama seconds" +%Y-%m-%dT%H:%M:%SZ)"
  # Kalıplar kabukta açılır (eşleşmeyen kalıp boş kalır); adlar NUL ile ayrılır.
  (
    cd "$A" || exit 1
    shopt -s nullglob
    while IFS= read -r kalip; do
      [ -n "$kalip" ] || continue
      # shellcheck disable=SC2086
      for yol in $kalip; do
        if [ -f "$yol" ] && [ ! -L "$yol" ]; then printf '%s\0' "$yol"; fi
      done
    done <"$liste"
  ) >"$g/dosyalar" || sebep="liste-okunamadi"
  [ -n "$sebep" ] || sayi="$(tr -cd '\0' <"$g/dosyalar" | wc -c)"
  if [ -z "$sebep" ] && [ "$sayi" -eq 0 ]; then
    sebep="bos"
  elif [ -z "$sebep" ]; then
    tar -C "$A" --null --no-recursion -T "$g/dosyalar" -cf - | age -r "$acik" >"$g/$ad"
    local borular=("${PIPESTATUS[@]}")
    if [ "${borular[0]}" != 0 ] || [ "${borular[1]}" != 0 ]; then
      sebep="paketlenemedi"
    elif ! boyut="$(stat -c %s "$g/$ad")" || [ "$boyut" -eq 0 ]; then
      sebep="paketlenemedi"
    else
      yukle "$ortam" "$g" "$ad" "depo:$KOVA/$ortam/$kod/$ad" "$bitis"
      sonuc=$?
      if [ "$sonuc" = 1 ]; then
        sebep="yuklenemedi"
      elif [ "$sonuc" != 0 ]; then
        sebep="boyut-tutmadi"
      fi
    fi
  fi
  rm -rf "$g"
  if [ -n "$sebep" ]; then
    kayit "$ortam" "$kod" "gizli" "basarisiz" "$sebep" "$ad" 0
    echo "HATA $ortam gizli kopya: $sebep" >&2
    return 1
  fi
  kayit "$ortam" "$kod" "gizli" "basarili" "" "$ad" "$boyut"
  echo "gizli kopya $ortam $ad $sayi dosya $boyut"
}

if [ "${1:-}" = "--gizli" ]; then
  gizli_kopyala "$2" && ikinci_kopyala "$2" "$GIZLI_KOPYA_ADI"
  exit $?
fi
if [ "${1:-}" = "--ikinci" ]; then
  ikinci_kopyala "$2" "$3"
  exit $?
fi
if [ "${1:-}" = "--dosya" ]; then
  dosya_yedekle "$2" "$3"
  exit $?
fi
if [ "${1:-}" = "--temizle" ]; then
  temizle "$2" "$3"
  exit $?
fi
if [ $# -ge 3 ]; then
  yedekle "$1" "$2" "$3"
  exit $?
fi

durum=0
# Ortamlar hem kurulu site bilgilerinden hem çalışan veritabanı kutularından gelir: yedek işi hiç
# kurulmamış bir ortam da görünür.
if ! kutular="$(docker ps --format '{{.Names}}' --filter 'name=^veritabani-' </dev/null)"; then
  kayit "-" "-" "gece" "basarisiz" "kutu-listesi-okunamadi" "" 0
  durum=1
fi
ortamlar="$(
  for kutu in $kutular; do echo "${kutu#veritabani-}"; done
  for klasor in "$K"/siteler/*/; do [ -d "$klasor" ] && basename "$klasor"; done
)"
for ortam in $(printf '%s\n' "$ortamlar" | sort -u); do
  bilinen=" "
  for dosya in "$K/siteler/$ortam"/*; do
    [ -f "$dosya" ] || continue
    kod="$(basename "$dosya")"
    bilinen="$bilinen $(veritabani_adi "$kod") "
    if yedekle "$ortam" "$kod" "gece"; then
      temizle "$ortam" "$kod" || durum=1
    else
      durum=1
    fi
    # Sahip panelinin dosyası yoktur (kart 0398).
    if [ "$kod" = "altyapi--sahip" ]; then
      :
    elif dosya_yedekle "$ortam" "$kod"; then
      dosya_temizle "$ortam" "$kod" || durum=1
    else
      durum=1
    fi
    ikinci_kopyala "$ortam" "$kod" || durum=1
  done
  # Siteleri olan ortamın gizli kopyası (kart 0444, karar 0259): kurulmamışsa da denenir, kayıt kırmızı yazar.
  if [ "$bilinen" != " " ]; then
    if gizli_kopyala "$ortam"; then
      temizle "$ortam" "$GIZLI_KOPYA_ADI" || durum=1
    else
      durum=1
    fi
    ikinci_kopyala "$ortam" "$GIZLI_KOPYA_ADI" || durum=1
  fi
  # Anahtarı olmayan site sessizce yedeksiz kalmasın. Çift alt çizgili adlar geri yüklemenin ara
  # veritabanlarıdır, sunucu denetimi onları ayrıca kırmızı sayar.
  if ! dblar="$(docker exec "veritabani-$ortam" psql -U postgres -Atc "select datname from pg_database where datname like 'site\_%' and datname not like '%\_\_%'" </dev/null)"; then
    kayit "$ortam" "-" "gece" "basarisiz" "site-listesi-okunamadi" "" 0
    durum=1
    continue
  fi
  for db in $dblar; do
    case "$bilinen" in
    *" $db "*) ;;
    *)
      kayit "$ortam" "$db" "gece" "basarisiz" "anahtar-yok" "" 0
      echo "HATA $ortam/$db: anahtar bilgisi yok" >&2
      durum=1
      ;;
    esac
  done
done
exit "$durum"
