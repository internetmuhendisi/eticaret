-- Geri dönüş: geri alınabilir. Yoklamanın son cevapları (kart 0399); tablo silinince sonraki yoklama yeniden doldurur.
CREATE TABLE "site_durumlari" (
	"site" text PRIMARY KEY NOT NULL,
	"sonuc" text NOT NULL,
	"ayrinti" text,
	"deneme_zamani" timestamp with time zone NOT NULL,
	"sure_ms" integer NOT NULL,
	"cevap" jsonb,
	"cevap_zamani" timestamp with time zone,
	CONSTRAINT "site_durumlari_sonuc" CHECK ("site_durumlari"."sonuc" in ('tamam', 'durum-ucu-yok', 'reddedildi', 'bakimda', 'ulasilamadi', 'gecersiz-cevap'))
);
