# 0364 · "Yeni site kur" ilk kayıtta göndermiyor, kuru çalıştırma site adı taramasını atlıyor

## Amaç

Kart 0352'nin kurulumunda (Toprak Atölye, 2026-11-29) iki eksik bulundu.

1. `kayit-ve-hat` adımı siteyi kaydedip ana dala aldı ama GitHub'a göndermedi, "hat hiç çalışmamış" diye bekledi. `kayitIslemleri` gönderme kararını git'in kayıttan önceki hâline göre verir: kopyada kaydedilecek değişiklik varken dalın ucu ana dalınkiyle aynıdır (`anaDalDaliIceriyor` doğru) ve ana dal origin'dekiyle aynıdır (`uzakAnaDaliIceriyor` doğru), bu yüzden "gonder" eklenmez. Durum dosyası kaydı yazdığı için yeniden çalıştırma da göndermez; gönderme bir kez elle yapıldı (kart 0352'nin sonucunda).
2. `--kuru` "seramik" kod adıyla geçti, gerçek çalıştırmanın doğrulama adımı `cekirdek/testler/site-adi-yok.test.ts` ile durdu: kod adı sıradan bir sözcük, çekirdekte demo1'in "Seramik Saksı" ürününde ve iki testte geçiyor. Kuru çalıştırma bu taramayı yapmıyor; kod adı da çekirdekte geçip geçmediğine bakılmadan öneriliyor ve kabul ediliyor.

## Olmazsa olmazlar

- Ana dala alma yapılan her çalışmada gönderme de yapılır; kural birim testinde, eski kuralla kırmızı.
- Durumda kayıt varken uzak ana dal kaydı içermiyorsa komut gönderir (yarıda kalan gönderme sürer).
- Kod adı (ve görünen ad) çekirdekte ya da bileşenlerde geçiyorsa cevapların denetimi durur ve nedenini söyler; `--kuru` da aynı denetimden geçer.

## Sınırlar

- `site-adi-yok.test.ts`'in kuralı gevşetilmez.
- Demo paketlerinin ürün adları değiştirilmez.

## Bitti sayılır

- İki kural testte, bilerek bozularak kırmızı.
- `planlar/komutlar.md` "Komutla" bölümünde öğrenilen olarak yazılı.

## Durum

yapılacak
