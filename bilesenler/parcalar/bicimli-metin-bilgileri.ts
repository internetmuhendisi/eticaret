// Biçimli metin alanının bilgi kutuları (kart 0368, karar 0217): metne konan, yerine sonradan bir değer gelecek alan.
// Bilgi kutusu tek parçadır (<span data-bilgi="ad">Etiket</span>): yazılmaz, bölünmez, silinir ya da taşınır. Koşullu
// parça bir işarettir (<span data-kosul="ad">…</span>): içindeki yazı ancak o bilgi doluysa görünür; kullanan
// sayfa bu iki öğeyi kendi biçimine çevirir (yasal metinler: cekirdek/moduller/yasal-metinler/isaretler.ts).
import { Mark, mergeAttributes, Node } from "@tiptap/react";

export const bilgiKutusu = (etiket: (ad: string) => string) =>
  Node.create({
    name: "bilgi",
    group: "inline",
    inline: true,
    atom: true,
    selectable: true,
    draggable: false,
    addAttributes() {
      return {
        ad: {
          default: "",
          parseHTML: (oge: HTMLElement) => oge.getAttribute("data-bilgi") ?? "",
          renderHTML: (nitelikler: { ad: string }) => ({ "data-bilgi": nitelikler.ad }),
        },
      };
    },
    parseHTML() {
      return [{ tag: "span[data-bilgi]" }];
    },
    renderHTML({ node, HTMLAttributes }) {
      return [
        "span",
        mergeAttributes(HTMLAttributes, {
          class:
            "rounded-kucuk border border-dashed border-alan-kenari bg-yuzey px-1 whitespace-nowrap",
        }),
        etiket(String(node.attrs["ad"])),
      ];
    },
    renderText({ node }) {
      return etiket(String(node.attrs["ad"]));
    },
  });

export const kosulluParca = Mark.create({
  name: "kosul",
  inclusive: false,
  addAttributes() {
    return {
      ad: {
        default: "",
        parseHTML: (oge: HTMLElement) => oge.getAttribute("data-kosul") ?? "",
        renderHTML: (nitelikler: { ad: string }) => ({ "data-kosul": nitelikler.ad }),
      },
    };
  },
  parseHTML() {
    return [{ tag: "span[data-kosul]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      "span",
      mergeAttributes(HTMLAttributes, { class: "underline decoration-dotted underline-offset-2" }),
      0,
    ];
  },
});
