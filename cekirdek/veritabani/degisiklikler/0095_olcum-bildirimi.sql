-- Geri dönüş: geri alınabilir. Boş yeni alan; eski kod okumaz. Geri dönülürse sipariş alındı sayfası satın almayı ölçüm aracına göndermez.
-- Kart 0474 (karar 0272): satın almanın ölçüm aracına gönderildiği an; sipariş alındı sayfası bir kez yazar.
ALTER TABLE "siparisler" ADD COLUMN "olcum_bildirim_zamani" timestamp with time zone;
