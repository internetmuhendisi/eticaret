-- Geri dönüş: geri alınabilir. Dört yeni tablo (Trendyol siparişinin satırları, bildirimleri, fatura bağlantıları, iadeleri) eski kodda okunmaz; genişleyen neden ve panel bildirimi denetimleri yeni hâlinde bırakılır (yeni değerli satırlar varken eski denetime dönülemez).
CREATE TABLE "trendyol_fatura_baglantilari" (
	"belirtec" text PRIMARY KEY NOT NULL,
	"siparis_kimligi" uuid NOT NULL,
	"olusturma_zamani" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trendyol_fatura_baglantilari_siparis_kimligi_unique" UNIQUE("siparis_kimligi")
);
--> statement-breakpoint
CREATE TABLE "trendyol_iadeleri" (
	"kalem_kimligi" text PRIMARY KEY NOT NULL,
	"iade_kimligi" text NOT NULL,
	"paket_kimligi" text NOT NULL,
	"satir_kimligi" text NOT NULL,
	"durum" text NOT NULL,
	"iade_zamani" timestamp with time zone,
	"ilk_gorulme_zamani" timestamp with time zone DEFAULT now() NOT NULL,
	"guncellenme_zamani" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "trendyol_siparis_bildirimleri" (
	"paket_kimligi" text NOT NULL,
	"tur" text NOT NULL,
	"durum" text DEFAULT 'bekliyor' NOT NULL,
	"hata" text,
	"istek_zamani" timestamp with time zone DEFAULT now() NOT NULL,
	"surum" integer DEFAULT 1 NOT NULL,
	"gonderilme_zamani" timestamp with time zone,
	CONSTRAINT "trendyol_siparis_bildirimleri_paket_kimligi_tur_pk" PRIMARY KEY("paket_kimligi","tur"),
	CONSTRAINT "trendyol_siparis_bildirimleri_tur" CHECK ("trendyol_siparis_bildirimleri"."tur" in ('hazirla', 'fatura', 'faturalandi', 'tedarik-edilemedi')),
	CONSTRAINT "trendyol_siparis_bildirimleri_durum" CHECK ("trendyol_siparis_bildirimleri"."durum" in ('bekliyor', 'gonderiliyor', 'gonderildi', 'hata'))
);
--> statement-breakpoint
CREATE TABLE "trendyol_siparis_satirlari" (
	"paket_kimligi" text NOT NULL,
	"satir_kimligi" text NOT NULL,
	"sira" integer NOT NULL,
	"adet" integer NOT NULL,
	CONSTRAINT "trendyol_siparis_satirlari_paket_kimligi_satir_kimligi_pk" PRIMARY KEY("paket_kimligi","satir_kimligi")
);
--> statement-breakpoint
ALTER TABLE "siparis_gecmisi" DROP CONSTRAINT "siparis_gecmisi_neden";--> statement-breakpoint
ALTER TABLE "siparis_iadeleri" DROP CONSTRAINT "siparis_iadeleri_neden";--> statement-breakpoint
ALTER TABLE "panel_bildirimleri" DROP CONSTRAINT "panel_bildirimleri_bildirim";--> statement-breakpoint
ALTER TABLE "trendyol_fatura_baglantilari" ADD CONSTRAINT "trendyol_fatura_baglantilari_siparis_kimligi_siparisler_kimlik_fk" FOREIGN KEY ("siparis_kimligi") REFERENCES "public"."siparisler"("kimlik") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "trendyol_iadeleri_paket" ON "trendyol_iadeleri" USING btree ("paket_kimligi");--> statement-breakpoint
CREATE INDEX "trendyol_siparis_bildirimleri_bekleyen" ON "trendyol_siparis_bildirimleri" USING btree ("istek_zamani") WHERE "trendyol_siparis_bildirimleri"."durum" = 'bekliyor';--> statement-breakpoint
ALTER TABLE "siparis_gecmisi" ADD CONSTRAINT "siparis_gecmisi_neden" CHECK ("siparis_gecmisi"."neden" in ('olusturuldu', 'panelden-olusturuldu', 'havale-suresi-doldu', 'havale-bildirildi', 'havale-onaylandi', 'hazirlamaya-alindi', 'kargoya-verildi', 'kargo-duzeltildi', 'teslim-edildi', 'yonetici-iptali', 'iade-yapildi', 'iade-talebi-alindi', 'iade-talebi-onaylandi', 'iade-talebi-reddedildi', 'musteri-iptali', 'adres-duzeltildi', 'kanaldan-geldi', 'stok-yetmedi', 'kanalda-iptal', 'kanalda-kargoya-verildi', 'kanalda-teslim-edildi', 'stok-tamamlandi'));--> statement-breakpoint
ALTER TABLE "siparis_iadeleri" ADD CONSTRAINT "siparis_iadeleri_neden" CHECK ("siparis_iadeleri"."neden" in ('musteri-vazgecti', 'beklentiyi-karsilamadi', 'kusurlu-hasarli', 'yanlis-urun', 'beden-uymadi', 'stok-yok', 'diger', 'odeme-alinmadi', 'kanalda-iptal', 'kanalda-iade'));--> statement-breakpoint
ALTER TABLE "panel_bildirimleri" ADD CONSTRAINT "panel_bildirimleri_bildirim" CHECK ("panel_bildirimleri"."bildirim" in ('yeni-siparis', 'havale-bildirimi', 'iade-talebi', 'iptal', 'stok', 'yorum', 'kartla-odeme-uyusmazligi', 'bekleyen-iade', 'hatali-is', 'demo', 'trendyol-ret', 'trendyol-siparis-ret'));