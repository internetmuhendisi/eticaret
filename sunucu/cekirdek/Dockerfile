# check=skip=InvalidDefaultArgInFrom
# Çekirdeğin Docker görüntüsü (kart 0015, karar 0027). Görüntüde site klasörü ve gizli bilgi
# yoktur; ikisi de kutu çalışırken dışarıdan verilir. Üretmek: pnpm cekirdek-goruntusu
# Bağlam çalışma alanının köküdür; içeri yalnız Dockerfile.dockerignore'un izin verdiği dosyalar girer.
#
# Çalıştırmak:
#   docker run -v <site klasörü>:/siteler/<kod-adi>:ro -e SITE_KLASORU=/siteler/<kod-adi> \
#     -e VERITABANI_ADRESI=... -p 3000:3000 altyapi-cekirdek:<sürüm>
# Sunucuda gizli bilgi ortam değişkeniyle değil, dosyayla verilir: VERITABANI_ADRESI_DOSYASI=
# /run/secrets/veritabani_adresi ve kutu sitenin kendi kullanıcı numarasıyla çalışır (karar 0031).

# Node.js ve pnpm sürümleri kökteki package.json'dan gelir (karar 0016); komut onları buraya
# verir. Varsayılan değer yoktur, sürüm ikinci bir yerde yazmaz (ilk satırdaki uyarı bu yüzden kapalı).
ARG NODE_SURUMU

FROM node:${NODE_SURUMU}-alpine AS derleme
ARG PNPM_SURUMU
WORKDIR /kaynak
ENV NEXT_TELEMETRY_DISABLED=1
# pnpm tam sürümüyle kurulur. Sürümü pnpm'in kendisi denetlemez (pm-on-fail=ignore); yereldeki
# kurulum da böyle çalışır ve kilit dosyası iki yerde aynı okunur (karar 0027).
RUN npm install --global --silent "pnpm@${PNPM_SURUMU}"
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# Bağımlılık yamaları (karar 0130): pnpm kurulumda okur, yoksa kurulum durur.
COPY yamalar/ yamalar/
COPY cekirdek/uygulama/package.json cekirdek/uygulama/
COPY bilesenler/package.json bilesenler/
COPY sahip-paneli/package.json sahip-paneli/
RUN pnpm install --frozen-lockfile --ignore-scripts --config.pm-on-fail=ignore
COPY . .
RUN pnpm --filter cekirdek-uygulama derle
# Sahip paneli (kart 0398, karar 0237) aynı görüntüdedir, ayrı kutuda açılır: node sahip-paneli/server.js.
RUN pnpm --filter ./sahip-paneli derle
# Sahip panelinin sunucu aracı: veritabanını günceller, altyapı sahibinin hesabını açar (geçici kutuda).
RUN pnpm exec esbuild sahip-paneli/sunucuda.ts --bundle --platform=node \
      --format=esm --target=node24 --external:pg-native --external:sharp --log-level=warning \
      --banner:js="import { createRequire as __requireKur } from 'node:module'; const require = __requireKur(import.meta.url);" \
      --outfile=/kaynak/sahip/sunucuda.mjs \
    && cp -R sahip-paneli/veritabani/degisiklikler /kaynak/sahip/degisiklikler
# Sunucuda veritabanı değişikliklerini uygulayan parça (kart 0039, karar 0034): kullandığı paketler
# içine gömülü tek dosya. pg CommonJS'tir; require gömülü dosyada yeniden tanımlanır.
RUN pnpm exec esbuild cekirdek/veritabani/sunucuda-guncelle.ts --bundle --platform=node \
      --format=esm --target=node24 --external:pg-native --log-level=warning \
      --banner:js="import { createRequire as __requireKur } from 'node:module'; const require = __requireKur(import.meta.url);" \
      --outfile=/kaynak/veritabani/guncelle.mjs \
    && cp -R cekirdek/veritabani/degisiklikler /kaynak/veritabani/degisiklikler
# Sahip panelinin Sürümler ekranı (kart 0402, karar 0243) sürüm notlarını ve değişikliklerin geri dönüş notlarını
# çalışırken okur; Next.js'in sunucusu çalışma klasörünü sahip-paneli/'ne aldığı için ikisi ../cekirdek/ altındadır.
RUN mkdir -p /kaynak/surumler/cekirdek/surum-notlari /kaynak/surumler/cekirdek/veritabani \
    && cp cekirdek/surum-notlari/*.md /kaynak/surumler/cekirdek/surum-notlari/ \
    && cp -R cekirdek/veritabani/degisiklikler /kaynak/surumler/cekirdek/veritabani/degisiklikler
# Hata izleme aracının sunucudaki denemesi (kart 0022, karar 0036): yalnız docker exec ile çalışır.
RUN pnpm exec esbuild cekirdek/izleme/hata-izleme-denemesi.ts --bundle --platform=node \
      --format=esm --target=node24 --log-level=warning \
      --outfile=/kaynak/izleme/hata-denemesi.mjs
# Arka plan süreci ve denemesi (kart 0031, karar 0049): kullandıkları paketler içine gömülü tek dosyalar.
# sharp gömülmez (kart 0087): yerli ikili dosya taşır. Başlangıç kataloğunun görselleri onu uygulamanın
# node_modules klasöründen yükler. Paketlerin başındaki satır createRequire'ı takma adla alır (kart 0340): gömülü
# kütüphane (fflate) aynı adı içe aktarınca modül açılmıyordu; her paketin Node'da açıldığını
# komutlar/testler/goruntu-paketleri.test.ts denetler.
RUN pnpm exec esbuild cekirdek/arka-plan-isleri/surec.ts cekirdek/arka-plan-isleri/deneme.ts \
      --bundle --platform=node --format=esm --target=node24 --external:pg-native --external:sharp \
      --log-level=warning \
      --banner:js="import { createRequire as __requireKur } from 'node:module'; const require = __requireKur(import.meta.url);" \
      --outdir=/kaynak/arka-plan --out-extension:.js=.mjs

# Sunucuda yönetici açan parça (kart 0048, karar 0054): dışarıya uç açmaz, geçici kutuda çalışır. Mağaza sahibinin
# davetini ve demo içe aktarma isteğini de yazar (kart 0350); demo servisi sharp'ı gömmez, istek görsel işlemez.
RUN pnpm exec esbuild cekirdek/moduller/ekip/sunucuda-yonetici.ts --bundle --platform=node \
      --format=esm --target=node24 --external:pg-native --external:sharp --log-level=warning \
      --banner:js="import { createRequire as __requireKur } from 'node:module'; const require = __requireKur(import.meta.url);" \
      --outfile=/kaynak/yonetici/yonetici.mjs

FROM node:${NODE_SURUMU}-alpine
ARG CEKIRDEK_SURUMU
LABEL org.opencontainers.image.version="${CEKIRDEK_SURUMU}"
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000
WORKDIR /uygulama
# Kod kök kullanıcıya aittir ve uygulama onu değiştiremez; uygulama node kullanıcısıyla çalışır.
COPY --from=derleme /kaynak/cekirdek/uygulama/.next/standalone ./
COPY --from=derleme /kaynak/cekirdek/uygulama/.next/static ./cekirdek/uygulama/.next/static
# İki uygulamanın kendi başına çalışan klasörleri aynı köke açılır: paylaştıkları paketler aynı sürümdedir.
COPY --from=derleme /kaynak/sahip-paneli/.next/standalone ./
COPY --from=derleme /kaynak/sahip-paneli/.next/static ./sahip-paneli/.next/static
COPY --from=derleme /kaynak/sahip ./sahip
COPY --from=derleme /kaynak/surumler/cekirdek ./cekirdek
COPY --from=derleme /kaynak/veritabani ./veritabani
COPY --from=derleme /kaynak/izleme ./izleme
COPY --from=derleme /kaynak/arka-plan ./arka-plan
COPY --from=derleme /kaynak/yonetici ./yonetici
USER node
EXPOSE 3000
CMD ["node", "cekirdek/uygulama/server.js"]
