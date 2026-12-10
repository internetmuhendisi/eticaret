// "Bu mağaza bir örnektir" şeridi (kart 0477, karar 0271): vitrinin ve ödeme sayfasının en üstünde. Görünüp
// görünmeyeceği tek kuraldadır (cekirdek/ayar-semasi/ornek-serit.ts); çerçeveler onu sorup bunu çizer.
import { metin } from "../metinler/site-metni";

export function OrnekMagazaSeridi() {
  return (
    <section
      aria-label={metin("vitrin.ornekMagaza.seritAdi")}
      className="odak-yazi-renginde bg-alt-kisim text-kucuk text-alt-kisim-ustu"
    >
      <p className="mx-auto w-full max-w-icerik px-4 py-2 text-center tablet:px-6">
        {metin("vitrin.ornekMagaza.aciklama")}
      </p>
    </section>
  );
}
