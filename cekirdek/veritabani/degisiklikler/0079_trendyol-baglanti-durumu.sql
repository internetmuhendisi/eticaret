-- Geri dönüş: geri alınabilir. Yeni tablo (kart 0385): eski kod okumaz ve yazmaz; geri dönerken tablo kalabilir, silinmesi yalnız Trendyol bağlantısının durumunu kaybettirir.
CREATE TABLE "trendyol_baglanti_durumu" (
	"tek" boolean PRIMARY KEY DEFAULT true NOT NULL,
	"son_basarili_zaman" timestamp with time zone,
	"son_basarisiz_zaman" timestamp with time zone,
	"son_hata_turu" text,
	"son_hata_ucu" text,
	"son_yoklama_zaman" timestamp with time zone,
	CONSTRAINT "trendyol_baglanti_durumu_tek" CHECK ("trendyol_baglanti_durumu"."tek"),
	CONSTRAINT "trendyol_baglanti_durumu_hata_turu" CHECK ("trendyol_baglanti_durumu"."son_hata_turu" is null or "trendyol_baglanti_durumu"."son_hata_turu" in ('ulasilamadi', 'yetki', 'sinir', 'istek', 'sunucu', 'yanit'))
);
