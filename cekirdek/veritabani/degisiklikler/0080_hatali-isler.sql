-- Geri dönüş: geri alınabilir. Kart 0059: yeni sütun (bildirim_zamani) eski kodca okunmaz; hatalı işlerin indeksi bitiş zamanına geçer; panel bildirimine 'hatali-is' eklenir (eski kod yazmaz, varsa satır kalır).
ALTER TABLE "panel_bildirimleri" DROP CONSTRAINT "panel_bildirimleri_bildirim";--> statement-breakpoint
DROP INDEX "arka_plan_isleri_hatali";--> statement-breakpoint
ALTER TABLE "arka_plan_isleri" ADD COLUMN "bildirim_zamani" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "arka_plan_isleri_hatali" ON "arka_plan_isleri" USING btree ("bitis_zamani") WHERE "arka_plan_isleri"."durum" = 'hata';--> statement-breakpoint
ALTER TABLE "panel_bildirimleri" ADD CONSTRAINT "panel_bildirimleri_bildirim" CHECK ("panel_bildirimleri"."bildirim" in ('yeni-siparis', 'havale-bildirimi', 'iade-talebi', 'iptal', 'stok', 'yorum', 'kartla-odeme-uyusmazligi', 'bekleyen-iade', 'hatali-is', 'demo'));