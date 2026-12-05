# ✦ Mesélő

Saját, helyi karakteres AI csevegő – mint a character.ai, csak a **te gépeden**, a **te modelleddel**
(Qwen4-35B-A3B + llama-server), előfizetés nélkül, telefonról is.

- **Karakterek**: létrehozás, szerkesztés, kép vagy emoji, címkék, keresés
- **✨ Karakter generálása ötletből**: írsz egy mondatot, az AI megírja a teljes karaktert (magyar és angol nyitóüzenettel)
- **Magyar vagy angol történet**: beszélgetésenként választható, az AI végig csak azon a nyelven ír
  (menet közben is átváltható a beszélgetés fejlécében lévő HU/EN gombbal)
- **Kreativitás**: Pontos / Kiegyensúlyozott / Kreatív / Vad előbeállítások + részletes csúszkák
  (temperature, top-p, top-k, min-p, ismétlés-büntetés, DRY, XTC, max. hossz), válaszhossz (rövid/közepes/hosszú)
- **Válasz-változatok**: ‹ › nyilakkal vagy oldalra húzással lapozhatsz, ↻ új választ kér
- **Üzenetek** szerkesztése, másolása, törlése, visszatekerés egy korábbi pontra, **Stop** gomb
- **Elágazás**: bármelyik üzenettől új beszélgetést indíthatsz (mint a ChatGPT-ben), az eredeti megmarad
- **Üresen küldve** az AI folytatja a történetet
- **Memória**: hosszú beszélgetésnél az AI automatikusan összefoglalja a régi részeket, hogy ne felejtse el őket;
  kézzel is szerkeszthető (📖 gomb a beszélgetésben)
- **Karakterkártya import/export** (SillyTavern / Chub PNG és JSON) – több ezer kész karakter tölthető be
- **Telefonon** is: mobilra tervezett felület, QR-kóddal megnyitható, kezdőképernyőre tehető
- Minden adat a saját gépeden marad (`data` mappa), a telefon és a gép ugyanazokat a beszélgetéseket látja

Nem kell semmit telepíteni a Pythonon kívül (csak a szabványos könyvtárat használja).

---

## Indítás (Windows)

1. **Töltsd le** ezt a mappát (pl. `E:\Professional\meselo`):
   GitHubon *Code → Download ZIP*, majd csomagold ki – vagy `git clone`.
2. **Dupla kattintás a `start.bat`-ra.**
   - Ha nincs Python a gépen, felajánlja a telepítést (`winget install Python.Python.3.12`), utána indítsd újra.
   - Első indításkor létrejön a `config.ini`. A llama mappád (`E:\Professional\llama`) és a parancsod
     paraméterei már be vannak írva – ha valamit módosítanál (pl. másik modell), azt ott teheted meg.
3. A Mesélő elindítja a llama-servert, megnyitja a böngészőt (`http://localhost:8000`), és a konzolban
   kiírja a telefonos címet egy QR-kóddal együtt.

Leállítás: `Ctrl+C` a konzolablakban, vagy egyszerűen zárd be az ablakot (a llama-server is leáll vele).

> Ha a llama-servert inkább kézzel indítod, az is jó: a Mesélő észreveszi, hogy már fut a 8080-as porton,
> és azt használja. (Vagy a `config.ini`-ben: `autostart = no`.)

## Telefonon

**Otthon, ugyanazon a Wi-Fi-n** – semmi extra nem kell:
olvasd be a konzolban (vagy a *Beállítások → Telefonos elérés* részben) látható QR-kódot, vagy írd be a címet,
pl. `http://192.168.1.23:8000`.

- Az első indításkor a Windows tűzfal megkérdezi, hogy a Python elérhető legyen-e a hálózaton → **Engedélyezd**.
  (Ha a telefon nem éri el: a Windows a Wi-Fi-t valószínűleg „Nyilvános” hálózatnak tekinti – állítsd „Magán”-ra,
  vagy engedélyezd a Pythont a nyilvános hálózatokon is.)

**Bárhonnan (mobilnetről is)** – ehhez a **Tailscale** a legegyszerűbb és biztonságos:

1. Telepítsd a Tailscale-t a gépre és a telefonra (<https://tailscale.com/download>), és mindkettőn
   ugyanazzal a fiókkal jelentkezz be.
2. Indítsd újra a Mesélőt – a konzol és a Beállítások oldal ekkor már a Tailscale-es címet is mutatja
   (pl. `http://100.x.y.z:8000`) QR-kóddal. A telefonon legyen bekapcsolva a Tailscale.

Nem kell portot nyitni a routeren, és rajtad kívül senki sem éri el.
*(Opcionális: `tailscale serve --bg 8000` paranccsal HTTPS-címet is kaphatsz, pl. `https://gepnev.tailnet.ts.net`.)*

**Tipp:** a telefonos böngésző menüjében válaszd a *Hozzáadás a kezdőképernyőhöz* lehetőséget –
így külön alkalmazásként, teljes képernyőn indul.

**Jelszó:** ha szeretnéd, a `config.ini`-ben az `[app]` részben állíts be egy `password`-öt.

## Használat

| Mit szeretnél? | Hogyan? |
|---|---|
| Új történet | Karakter → nyelv kiválasztása (HU / EN) → *Új beszélgetés* |
| Az AI folytassa | Küldj üres üzenetet |
| Másik válasz | ‹ › nyilak / húzd oldalra az utolsó választ / ↻ |
| Üzenet szerkesztése, törlése, visszatekerés | Koppints az üzenetre |
| Új ág (új beszélgetés egy korábbi ponttól) | Koppints bármelyik üzenetre → elágazás ikon (első gomb) – az eredeti beszélgetés változatlan marad |
| Ne felejtsen el semmit | 📖 Memória – írd bele a fontos dolgokat, vagy kérj összefoglalót |
| Kreatívabb / pontosabb válaszok | Beállítások → Kreativitás |
| Saját instrukció minden karakterhez | Beállítások → Egyedi utasítások |
| Kész karakterek | Karakterek → feltöltés ikon → SillyTavern / Chub PNG vagy JSON |
| Karakter megosztása | Karakter → ⋮ → Exportálás (PNG karakterkártya) |

A `{{char}}` a karakter, a `{{user}}` a te neved helyére kerül (a Beállításokban adhatod meg).
A szövegben a `*csillagok közé*` írt rész cselekvés (dőlt), az idézőjeles rész beszéd.

## Tudnivalók

- **Az adataid** a `data` mappában vannak (karakterek, beszélgetések, beállítások) – ezt mentsd, ha biztonsági
  másolatot szeretnél. Frissítéskor a `data` és a `config.ini` megmarad.
- **A llama-server** Windowson a saját ablakában fut (lent a tálcán), pont úgy, mint amikor kézzel indítod – ott látod a betöltést és az esetleges hibákat. A Mesélő bezárásakor ez az ablak is bezárul. Ha inkább a Mesélő ablakában látnád: `config.ini` → `[llama] console = loading` (ilyenkor a kimenet a `logs/llama-server.log` fájlba is kerül).
- **Kreativitás:** az appban beállított értékek minden kérésnél felülírják a `config.ini`-ben lévő
  `--temp`, `--top-p` stb. alapértékeket, így azokat nem kell módosítanod.
- **Memória (kontextus):** a `-c 32768` határozza meg, mennyire emlékszik az AI szó szerint. Ha a beszélgetés
  ennél hosszabb, a Mesélő a legrégebbi üzeneteket kihagyja a kérésből, és (ha be van kapcsolva) összefoglalja
  őket a Memóriába. A beszélgetésben egy vonal jelzi, honnantól emlékszik az AI szó szerint.
- **Lassú indulás, „Downloading …” és „failed to create symlink”?** A llama-server a `-hf` miatt a Hugging Face
  gyorsítótárát használja, ami szimbolikus linkeket hoz létre – ehhez Windowson rendszergazdai jog vagy a
  **Fejlesztői mód** kell (Gépház → Rendszer → Fejlesztőknek → Fejlesztői mód: Be). Kapcsold be egyszer, és a
  következő indítástól nem tölti le újra a modellt. (Alternatíva: az `args` sorban a `-hf …` helyett
  `-m "C:\út\a\modellhez.gguf"` a letöltött fájlra.)
- **Másik modell:** a `config.ini` `args` sorában írd át a `-hf ...` részt – bármilyen llama.cpp modellel működik.
- **Port foglalt?** A `config.ini`-ben átállíthatod (`[app] port`, `[llama] port`).

## Fájlok

```
start.bat              indítás Windowson (start.sh: Linux/macOS)
config.example.ini     alapbeállítások – ebből lesz az első induláskor a config.ini
server.py              szerver: llama-server indítása, adattárolás, webes felület kiszolgálása
web/                   a felület (HTML/CSS/JS, nincs build lépés)
defaults/characters/   az első indításkor betöltött példakarakterek
lib/qrcodegen.py       QR-kód generátor (Project Nayuki, MIT licenc)
```
