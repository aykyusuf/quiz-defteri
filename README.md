# Quiz Defteri

BT Etiği dersinin 10 bölümü için 752 soruluk çalışma ve deneme sitesi.
Site doğrudan sorularla açılır; bir defterin yaprakları gibi okunur, doğru cevaplar sarı fosforlu kalemle çizilidir.
Açık ve koyu teması var; ilk açılışta cihazın ayarına uyar.

## Neler var

- **Oku:** sorular cevapları ve açıklamalarıyla. Bölüm ve set (yeni, eski, ikisi) seçilir, bütün sorularda aranır.
- **Çöz:** cevaplar kapanır, sorular aynı sayfada cevaplanır.
- **Quizi başlat:** ekrandaki seçimi tek tek, büyük yazıyla çözersin; kaldığın yerden devam eder.
  Soru haritası doğruları, yanlışları ve boşları gösterir. "Çöz" ile aynı cevapları kullanır.
- **Tüm soruları oku:** 752 sorunun hepsi tek sayfada. Yazdırılabilir; Çöz açıkken cevapsız basılır.
- **Deneme:** soruları, bölümü, soru sayısını ve süreyi sen seçersin; cevaplar sonda görünür.
- **Yanlışlarım, İşaretlediklerim:** yanlış yaptığın ve işaretlediğin sorular.

İlerleme ve işaretler sadece kendi tarayıcında saklanır.

Bilgisayarda klavye: 1-4 şık seçer, Enter kontrol eder ve ilerler, ok tuşları soru değiştirir.

## Adresler

- `#/all`: bütün sorular. Adres seçimi tutar: `#/all/yeni`, `#/all/3`, `#/all/eski/3`.
- `#/quiz/yeni-3`: 3. bölümün yeni quizi.
- `#/mix/all`: bütün sorular karışık (`yeni` ve `eski` de olur).
- `#/wrong`, `#/marked`, `#/exam`: yanlışlar, işaretliler, deneme.

## Soruları güncellemek

Sorular `kaynak/*.txt` dosyalarından üretilir. Bir soruyu düzeltmek için:

1. `kaynak/` içindeki ilgili `.txt` dosyasını düzenle.
2. Proje klasöründe çalıştır: `python3 tools/convert.py`
3. Rapordaki **SORUNLAR** bölümü "yok" olmalı.
4. `index.html` içindeki `?v=` numaralarını bir artır; yoksa tarayıcı eski soruları gösterebilir.

`data/questions.js` elle düzenlenmez; her seferinde script tarafından yeniden yazılır.

## Kullanılanlar

- İkonlar: [Tabler Icons](https://tabler.io/icons) (MIT), `index.html` içinde.
- Yazı tipi: Sofia Sans, Google Fonts'tan yüklenir. İnternet yoksa site cihazdaki yazı tipiyle açılır.

## Yerelde açmak

`index.html` dosyasına çift tıklaman yeterli; sunucu gerekmez.
