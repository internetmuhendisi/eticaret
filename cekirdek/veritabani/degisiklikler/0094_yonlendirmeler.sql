-- Geri dönüş: geri alınabilir. Yeni tablo, yeni alan, yeni tetikleyici ve iki role yeni izin; eski kod okumaz. Geri dönülürse elle yönlendirmeler çalışmaz, kaldırılan ürün yine 404 alır; tablo ve alan kalır, yeniden ileri gidilince kaldığı yerden sürer.
-- Kart 0472 (karar 0269): elle yönlendirmeler ve kaldırılan ürünün sayfasının ilk açıldığı an.
CREATE TABLE "yonlendirmeler" (
	"kimlik" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kaynak_yolu" text NOT NULL,
	"kaynak_anahtari" text NOT NULL,
	"hedef_turu" text NOT NULL,
	"hedef_kayit_turu" text,
	"hedef_kayit_kimligi" uuid,
	"hedef_yolu" text,
	"hedef_yolu_anahtari" text,
	"olusturma_zamani" timestamp with time zone DEFAULT now() NOT NULL,
	"degisme_zamani" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "yonlendirmeler_hedef" CHECK (("yonlendirmeler"."hedef_turu" = 'kayit' and "yonlendirmeler"."hedef_kayit_turu" in ('kategori', 'marka', 'etiket', 'urun', 'blog-yazisi', 'sayfa') and "yonlendirmeler"."hedef_kayit_kimligi" is not null and "yonlendirmeler"."hedef_yolu" is null and "yonlendirmeler"."hedef_yolu_anahtari" is null) or ("yonlendirmeler"."hedef_turu" = 'yol' and "yonlendirmeler"."hedef_yolu" is not null and "yonlendirmeler"."hedef_yolu_anahtari" is not null and "yonlendirmeler"."hedef_kayit_turu" is null and "yonlendirmeler"."hedef_kayit_kimligi" is null)),
	CONSTRAINT "yonlendirmeler_uzunluk" CHECK (char_length("yonlendirmeler"."kaynak_yolu") <= 500 and char_length(coalesce("yonlendirmeler"."hedef_yolu", '')) <= 500),
	CONSTRAINT "yonlendirmeler_kaynak_bicimi" CHECK (left("yonlendirmeler"."kaynak_yolu", 1) = '/')
);
--> statement-breakpoint
ALTER TABLE "urunler" ADD COLUMN "ilk_yayin_zamani" timestamp with time zone;--> statement-breakpoint
CREATE UNIQUE INDEX "yonlendirmeler_kaynak" ON "yonlendirmeler" USING btree ("kaynak_anahtari");--> statement-breakpoint
CREATE INDEX "yonlendirmeler_hedef_yolu" ON "yonlendirmeler" USING btree ("hedef_yolu_anahtari");--> statement-breakpoint
-- Ürünün sayfasının ilk açıldığı an: yalnız bu tetikleyici yazar. Gelecekteki an (zamanlanmış ürün) yayın zamanı gelmeden
-- durum ya da zaman değişirse silinir ve yeniden kurulur; geçmişteki an bir daha değişmez (yazan güncelleme onu
-- boşaltsa ya da değiştirse de eski değer kalır).
CREATE OR REPLACE FUNCTION "urun_ilk_yayin_zamani"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD."ilk_yayin_zamani" IS NOT NULL AND OLD."ilk_yayin_zamani" <= now() THEN
    NEW."ilk_yayin_zamani" := OLD."ilk_yayin_zamani";
    RETURN NEW;
  END IF;
  IF NEW."ilk_yayin_zamani" IS NOT NULL AND NEW."ilk_yayin_zamani" > now() THEN
    NEW."ilk_yayin_zamani" := NULL;
  END IF;
  IF NEW."ilk_yayin_zamani" IS NULL AND NEW."silinme_zamani" IS NULL THEN
    IF NEW."durum" IN ('yayinda', 'gizli') THEN
      NEW."ilk_yayin_zamani" := now();
    ELSIF NEW."durum" = 'zamanlanmis' THEN
      NEW."ilk_yayin_zamani" := NEW."yayin_zamani";
    END IF;
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "urunler_ilk_yayin_zamani" BEFORE INSERT OR UPDATE ON "urunler" FOR EACH ROW EXECUTE FUNCTION "urun_ilk_yayin_zamani"();--> statement-breakpoint
-- Var olan ürünler: yayında, gizli ya da arşivdeki (silinmiş olsa da) ürün eklendiği an açılmış sayılır; zamanlanmış
-- ürün yayın zamanında. Taslak boş kalır.
UPDATE "urunler" SET "ilk_yayin_zamani" = CASE WHEN "durum" = 'zamanlanmis' THEN "yayin_zamani" ELSE "olusturma_zamani" END WHERE "durum" IN ('yayinda', 'gizli', 'arsiv', 'zamanlanmis');--> statement-breakpoint
INSERT INTO "rol_izinleri" ("rol_kimligi", "izin") SELECT "kimlik", 'yonlendirme.gor' FROM "roller" WHERE "kod" = 'gorevli';--> statement-breakpoint
INSERT INTO "rol_izinleri" ("rol_kimligi", "izin") SELECT "kimlik", 'yonlendirme.gor' FROM "roller" WHERE "kod" = 'icerik-editoru';--> statement-breakpoint
INSERT INTO "rol_izinleri" ("rol_kimligi", "izin") SELECT "kimlik", 'yonlendirme.degistir' FROM "roller" WHERE "kod" = 'icerik-editoru';