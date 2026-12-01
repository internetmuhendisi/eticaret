-- Geri dönüş: geri alınabilir. Yeni tablo (trendyol_siparisleri) ve bağlantı durumundaki yeni alan eski kodda okunmaz; tablo ve alan kaldırılarak dönülür (kurulan siparişler çekirdeğin siparişi olarak kalır).
CREATE TABLE "trendyol_siparisleri" (
	"paket_kimligi" text PRIMARY KEY NOT NULL,
	"trendyol_numarasi" text NOT NULL,
	"durum" text NOT NULL,
	"paket_zamani" timestamp with time zone NOT NULL,
	"siparis_kimligi" uuid,
	"hata" text,
	"hata_ayrintisi" text,
	"ilk_gorulme_zamani" timestamp with time zone DEFAULT now() NOT NULL,
	"guncellenme_zamani" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trendyol_siparisleri_hata" CHECK ("trendyol_siparisleri"."hata" is null or "trendyol_siparisleri"."hata" in ('barkod-yok', 'para-birimi', 'kalem-yok', 'kurulamadi')),
	CONSTRAINT "trendyol_siparisleri_kurulum" CHECK (("trendyol_siparisleri"."siparis_kimligi" is null) or ("trendyol_siparisleri"."hata" is null))
);
--> statement-breakpoint
ALTER TABLE "trendyol_baglanti_durumu" ADD COLUMN "son_siparis_cekme_zamani" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "trendyol_siparisleri" ADD CONSTRAINT "trendyol_siparisleri_siparis_kimligi_siparisler_kimlik_fk" FOREIGN KEY ("siparis_kimligi") REFERENCES "public"."siparisler"("kimlik") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "trendyol_siparisleri_siparis" ON "trendyol_siparisleri" USING btree ("siparis_kimligi");