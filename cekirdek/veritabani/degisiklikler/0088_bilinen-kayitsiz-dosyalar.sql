-- Geri dönüş: geri alınabilir. Yeni tablo; eski kod onu okumaz, bilinen dosyaları yine kayıtsız diye bildirir.
-- Kart 0416 (karar 0247): altyapı sahibinin bakıp bilerek bıraktığı kayıtsız dosyalar; gece raporu yalnız yenisi için uyarır.
CREATE TABLE "bilinen_kayitsiz_dosyalar" (
	"ad" text PRIMARY KEY NOT NULL,
	"neden" text NOT NULL,
	"isaretlenme_zamani" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bilinen_kayitsiz_dosyalar_neden" CHECK (char_length("bilinen_kayitsiz_dosyalar"."neden") between 1 and 300)
);
