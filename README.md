# Quiz Defteri

BT Etiği dersinin 10 bölümü için ~750 soruluk çalışma ve deneme sitesi.
Mavi kaplı bir okul defteri gibi: kapağı açılır, sayfaları çevrilir, şıklar fosforlu kalemle işaretlenir.
Açık ve koyu teması var; ilk açılışta cihazın ayarına uyar.

## Neler var

- **Bölümler:** her bölümün yeni ve eski quizi, sayfa sayfa çözülür.
- **Deneme sınavı:** kapsamı, soru sayısını ve süreyi sen seçersin; cevaplar sonda görünür.
- **Yanlışlarım, İşaretlediklerim:** yanlış yaptığın ve köşesini kıvırdığın sorular.
- **Tüm sorular (`#/all`):** bütün sorular cevaplarıyla tek sayfada. Kaynağa ve bölüme göre süzülür,
  aranır, cevapları gizlenip kendini denemek için kullanılır ve yazdırılır.
  Adres süzgeci tutar: `#/all/yeni`, `#/all/3`, `#/all/eski/3`.

İlerleme, işaretler ve kalem rengi sadece kendi tarayıcında saklanır.

## Soruları güncellemek

Sorular `kaynak/*.txt` dosyalarından üretilir. Bir soruyu düzeltmek için:

1. `kaynak/` içindeki ilgili `.txt` dosyasını düzenle.
2. Proje klasöründe çalıştır: `python3 tools/convert.py`
3. Rapordaki **SORUNLAR** bölümü "yok" olmalı.

`data/questions.js` elle düzenlenmez; her seferinde script tarafından yeniden yazılır.

## Kullanılanlar

- Sayfa çevirme efekti: [StPageFlip](https://github.com/Nodlik/StPageFlip) (MIT), `js/vendor/` içinde.
- İkonlar: [Tabler Icons](https://tabler.io/icons) (MIT), `index.html` içinde.
- Yazı tipleri: Gabarito, Atkinson Hyperlegible Next ve Caveat, Google Fonts'tan yüklenir.
  İnternet yoksa site cihazdaki yazı tipleriyle açılır.

## Yerelde açmak

`index.html` dosyasına çift tıklaman yeterli; sunucu gerekmez.
