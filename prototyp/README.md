# Sale do nauki - prototyp (temat 7: Rezerwacja sal do nauki)

HTML + CSS + JavaScript bez frameworka. Dane przykładowe: `dane/sale.json`.
Rezerwacje zapisują się w `localStorage` przeglądarki.

Widok 3D budynku (UKEN, ul. Podchorążych 2) korzysta z three.js 0.170 ładowanego z CDN
(import map w `index.html`), więc wymaga internetu. Kod: `skrypty/budynek3d.js`.
Bryła jest odwzorowana ze zdjęcia lotniczego, a układ sal w środku jest poglądowy.
Budynek ma parter i 5 pięter oraz osobny blok z dwiema aulami (na parterze).
Każde pomieszczenie w modelu poza WC i klatkami schodowymi jest salą do rezerwacji
(47 sal na kondygnację + 2 aule = 284 rekordy).
Każda sala w `sale.json` ma `skrzydlo` (A–D, aule: `AU`) i `poziom` (0 = parter … 5).

## Uruchomienie

Dane wczytywane przez `fetch`, więc potrzebny jest serwer:

```bash
cd prototyp
python3 -m http.server 8000
```

## Ekrany

| Adres | Ekran |
|---|---|
| `#/` | Start |
| `#/sale` | Lista sal z filtrem (data, godziny, liczba osób); na komputerze lista + szczegóły |
| `#/sala/ID` | Szczegóły sali (na telefonie osobny ekran) |
| `#/budynek?pietro=N&sala=ID` | Budynek 3D: wybór piętra i sali, kolor = wolna / zajęta / za mała |
| `#/rezerwacja` | Formularz rezerwacji z walidacją |
| `#/potwierdzenie/ID` | Potwierdzenie |
| `#/moje` | Moje rezerwacje, anulowanie z potwierdzeniem |
