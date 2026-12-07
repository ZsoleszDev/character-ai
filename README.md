# ✦ Mesélő

Saját, helyi karakteres AI csevegő – mint a character.ai, csak a **te gépeden**, a **te modelleddel**
(Qwen4-35B-A3B + llama-server), előfizetés nélkül, telefonról is.

- **Karakterek**: létrehozás, szerkesztés, kép vagy emoji, címkék, keresés
- **✨ Karakter generálása ötletből**: írsz egy mondatot, az AI megírja a teljes karaktert (magyar és angol nyitóüzenettel)
- **Magyar vagy angol történet**: beszélgetésenként választható, az AI végig csak azon a nyelven ír
  (menet közben is átváltható a beszélgetés fejlécében lévő HU/EN gombbal)
- **Kreativitás**: Pontos / Kiegyensúlyozott / Kreatív / Vad előbeállítások + részletes csúszkák
  (temperature, top-p, top-k, min-p, ismétlés-büntetés, DRY, XTC, max. hossz), válaszhossz (rövid/közepes/hosszú/nagyon hosszú)
- **😊 Hangulat menet közben**: a történet bármely pontján átállíthatod a karakter hangulatát, személyiségét
  (vidám, vicces, szomorú, érzelmes, romantikus, drámai, titokzatos, ijesztő… – akár többet egyszerre),
  a válaszok hosszát és egy saját utasítást – a következő választól érvényes, csak arra a beszélgetésre
- **Válasz-változatok**: ‹ › nyilakkal vagy oldalra húzással lapozhatsz, ↻ új választ kér
- **Üzenetek** szerkesztése, másolása, törlése, visszatekerés egy korábbi pontra, **Stop** gomb
- **Elágazás**: bármelyik üzenettől új beszélgetést indíthatsz (mint a ChatGPT-ben), az eredeti megmarad
- **Üresen küldve** az AI folytatja a történetet
- **Szabad görgetés** generálás közben: ha felgörgetsz olvasni, a képernyő nem ugrik vissza; a ↓ gombbal visszaugrasz az aljára
- **Memória**: hosszú beszélgetésnél az AI automatikusan összefoglalja a régi részeket, hogy ne felejtse el őket;
  kézzel is szerkeszthető (📖 gomb a beszélgetésben)
- **Karakterkártya import/export** (SillyTavern / Chub PNG és JSON) – több ezer kész karakter tölthető be
- **Telefonon** is: mobilra tervezett felület, QR-kóddal megnyitható, kezdőképernyőre tehető –
  otthon Wi-Fi-n, **bárhonnan pedig ngrok-kal** (a telefonra nem kell semmit telepíteni)
- **Felhasználói fiókok**: mindenki csak a saját karaktereit és beszélgetéseit látja
- **Titkosított adatok**: a `data` mappában minden titkosítva van, a felhasználó jelszava nélkül nem olvasható ki
- Minden adat a saját gépeden marad, a telefon és a gép ugyanazokat a beszélgetéseket látja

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
4. **Első indításkor** a böngészőben létrehozod a fiókodat (felhasználónév + jelszó) – ez lesz az admin fiók.
   A beállító kód a konzolban is látszik, de a magától megnyíló böngészőben már be van írva.
   Ha egy korábbi verzióból frissítesz, a meglévő karaktereid és beszélgetéseid ebbe a fiókba kerülnek át, titkosítva.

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

**Bárhonnan (mobilnetről is) – ngrok.** A telefonra nem kell semmit telepíteni, a háttérben sem fogyaszt
semmit: egyszerűen megnyitod a címet a böngészőben. Egyszeri beállítás:

1. Regisztrálj ingyen: <https://ngrok.com>
2. Telepítsd az ngrok-ot a gépre – egy parancssorban: `winget install ngrok.ngrok`
   (vagy töltsd le az `ngrok.exe`-t, és tedd a Mesélő mappájába).
3. A `config.ini` végén, az `[ngrok]` részben:
   ```ini
   enabled = yes
   authtoken = ide_masold_a_tokened
   ```
   (Az authtokent itt találod: <https://dashboard.ngrok.com/get-started/your-authtoken>)
4. Indítsd újra a Mesélőt: kiírja az állandó címet (pl. `https://valami-nev.ngrok-free.dev`) egy QR-kóddal.
   Ez a cím újraindítás után is ugyanaz marad, így elég egyszer a kezdőképernyőre tenni.

Első megnyitáskor az ngrok egy figyelmeztető oldalt mutat („You are about to visit…”) – ott koppints a
**Visit Site** gombra (ezt az ingyenes ngrok minden új eszközön kéri).

> Az ngrok-kal a Mesélő az interneten is elérhető, ezért a belépés mindig kötelező, és a sikertelen
> próbálkozásokat a Mesélő korlátozza. Használj erős jelszót. A kapcsolat https-sel titkosított, de az
> ngrok szerverein halad át (ők technikailag beleláthatnak a forgalomba). Ha ez zavar, a **Tailscale** a
> végponttól végpontig titkosított alternatíva (ehhez a telefonon is futnia kell a Tailscale alkalmazásnak) –
> a Mesélő azt is magától felismeri, és kiírja a címét.

**Telepítés appként** (az ngrok-os https-címmel): Androidon Chrome → ⋮ → *Alkalmazás telepítése*;
iPhone-on Safari → Megosztás → *Főképernyőhöz adás*. Saját ikonnal, teljes képernyőn indul, és ha a gép épp
ki van kapcsolva, kiírja, hogy „A gép most nem elérhető”, majd magától újracsatlakozik, amint a Mesélő elindul.

## Felhasználók és titkosítás

- Az első fiók az **admin**. Új felhasználót a *Beállítások → Felhasználók → Új felhasználó* gombbal adhatsz
  hozzá: megadod a nevét, a Mesélő javasol egy kezdő jelszót, ezt elküldöd neki, ő pedig belépés után
  (*Beállítások → Fiók → Jelszó módosítása*) megváltoztathatja.
- **Mindenki csak a saját karaktereit, beszélgetéseit és beállításait látja.** Az admin sem fér hozzá mások adataihoz.
- **Titkosítás:** minden felhasználó adatai a `data/users/…` mappában a saját kulcsával titkosítva vannak, ezt a
  kulcsot pedig a jelszava védi. A fájlokból – még a fájlnevekből – sem derül ki semmi, a gépedhez hozzáférő
  ember sem tudja elolvasni a beszélgetéseket a jelszó nélkül. (A jelszavakat a Mesélő nem tárolja, csak egy
  ellenőrző lenyomatot, scrypt-tel.)
- **Elfelejtett jelszó:** pont a titkosítás miatt nem lehet visszaállítani. Ilyenkor az admin törli és újra
  létrehozza a felhasználót – a régi adatai elvesznek.
- **Eszközök:** a *Beállítások → Fiók → Eszközök* alatt látod, hol vagy bejelentkezve, és bármelyiket
  kijelentkeztetheted (pl. ha elveszett a telefonod). Jelszócsere után a többi eszközön újra be kell lépni.
- A bejelentkezés eszközönként megmarad (a Mesélő újraindítása után sem kell újra belépni).

## Használat

| Mit szeretnél? | Hogyan? |
|---|---|
| Új történet | Karakter → nyelv kiválasztása (HU / EN) → *Új beszélgetés* |
| Az AI folytassa | Küldj üres üzenetet |
| Más hangulat / személyiség (pl. vidám, szomorú, vicces, hosszan válaszoló) | 😊 gomb a beszélgetés fejlécében → válaszd ki → *Mentés* (vagy *Mentés + utolsó válasz újraírása*). A beviteli mező fölötti sávon látszik, mi van beállítva; ✕ = vissza az alapra |
| Másik válasz | ‹ › nyilak / húzd oldalra az utolsó választ / ↻ |
| Üzenet szerkesztése, törlése, visszatekerés | Koppints az üzenetre |
| Új ág (új beszélgetés egy korábbi ponttól) | Koppints bármelyik üzenetre → elágazás ikon (első gomb) – az eredeti beszélgetés változatlan marad |
| Ne felejtsen el semmit | 📖 Memória – írd bele a fontos dolgokat, vagy kérj összefoglalót |
| Kreatívabb / pontosabb válaszok | Beállítások → Kreativitás |
| Saját instrukció minden karakterhez | Beállítások → Egyedi utasítások |
| Kész karakterek | Karakterek → feltöltés ikon → SillyTavern / Chub PNG vagy JSON |
| Karakter megosztása | Karakter → ⋮ → Exportálás (PNG karakterkártya) |
| Új felhasználó (családtag, barát) | Beállítások → Felhasználók → Új felhasználó |
| Jelszó módosítása, kijelentkezés más eszközökről | Beállítások → Fiók |

A `{{char}}` a karakter, a `{{user}}` a te neved helyére kerül (a Beállításokban adhatod meg).
A szövegben a `*csillagok közé*` írt rész cselekvés (dőlt), az idézőjeles rész beszéd.

## Tudnivalók

- **Az adataid** a `data` mappában vannak, titkosítva – ezt mentsd, ha biztonsági másolatot szeretnél (a mentés
  is titkosított marad; visszaállítás után ugyanazokkal a jelszavakkal lehet belépni). Frissítéskor a `data` és a
  `config.ini` megmarad.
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
lib/vault.py           titkosítás és felhasználói fiókok
lib/qrcodegen.py       QR-kód generátor (Project Nayuki, MIT licenc)
```
