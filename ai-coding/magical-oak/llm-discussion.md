You said:
“Na Macintoshu želim da imam aplikaciju koja mi omogućava paralelno da slušam sa neke aplikacije, mikrofona ili Soundflower, kako god, da slušam glas, da koristim Whisper koji će mi konvertovati to, prebacivati audio iz nemačkog u realnu vremenu, ne da sačekam ceo govor, nego u realnom vremenu.”
00:33
ChatGPT said:
Dakle, želiš neku

You said:
Transcript Unavailable
00:01
ChatGPT said:
Naravno!

You said:
“I kada ga prevede u engleski, nakon toga da mi ispiše tekst, znači da mi kontinualno prevodi tekst i da ga mogu vidjeti, a ja u isto vreme želim da ja mogu da pričam na engleskom, da me sluša na drugom recimo mikrofonu”
00:20
ChatGPT said:
Dakle, ti ho

You said:
“i da on to automatski konvertuje sa engleskom, da automatski prevodi u nemački i ispisuje mi u tekstu. Da li postoji neka takva slična aplikacija, ili besplatna, ili eventualno koja se plaća, a ako ne, kako bi to mogli da razvijemo, recimo sa Whisper?”
00:19
ChatGPT said:
Postoje alate i

You said:
“Python, or whatever it is.”
00:01
ChatGPT said:
Dakle, već ima i profesionalnih alata koji rade simultani prevod, ali ako bi ti hteo da napraviš svoj, Whisper ti je odlična osnova. Prvo bi trebalo da koristiš audio routing, recimo Soundflower, da jedan mikrofon ide na Whisper, a drugi na drugi Whisper proces. Whisper može raditi transkripciju u realnom vremenu, a zatim bi na to dodao prevod, na primer koristeći neki API za prevođenje. Tako možeš paralelno da dobijaš tekst i prevod na oba jezika i da ga prikazuješ gde ti odgovara. Naravno, sve to zahteva malo kodiranja, ali je izvodljivo!

You said:
“Aplikacije za mekost postoje i koje od njih su besplatne i open source, a koje se plaćaju.”
00:06
ChatGPT said:
Na macOS-u možeš pogledati alate poput Audio Hijack-a (komercijalan, ali moćan) ili Loopback-a (plaća se). Od open-source opcija, tu je svakako Soundflower (besplatan, iako stariji), ili BlackHole, koji je moderniji i isto besplatan. Za transkripciju i prevođenje, Whisper je open-source, a za prevod možeš koristiti nešto poput Google Translate API-ja (plaća se po korištenju). Dakle, kombinacija open-source alata za audio i Whisper, uz neki prevodilački API, je potpuno izvediva.

You said:
“Ako nisi razumela, meni treba i da sam za originalnu aplikaciju, što sam ti postavio pitanje za nju, mislim da je aplikacija koja mi prevodi uživo tekst slušanje i prevod paralelno DALL·E post aplikacija, koja je open source, koja je bezplatna, koja se plaće, itd. za Macintosh”
00:25
ChatGPT said:
Razumem, dakle tražiš gotovu aplikaciju. Za simultano prevođenje i transkripciju na macOS-u, komercijalna rešenja uključuju aplikacije kao što su iTranslate ili Microsoft Translator, koje nude plaćene verzije. Za besplatne, donekle ograničene, možeš probati Google Translate aplikaciju, iako nije uvek real-time bez pauze. Open-source direktno u tom obliku baš i nema kao gotovu aplikaciju, ali Whisper, uz open-source projekte poput Translate Locally, možeš prilagoditi ako želiš nešto svoje.

You said:
Transcript Unavailable
00:00
ChatGPT said:
Nema na čemu! Ako ti zatreba još neka ideja ili se odlučiš da nešto sam razvijaš, tu sam da pomognem. Samo javi kako

You said:
“It's an enamel.”
00:01
ChatGPT said:
Uvek! Samo se

You said:
“A reci mi za TranslateLocali kakva je to aplikacija i što tačno radi?”
00:05
ChatGPT said:
Translate Locally

You said:
“od toga što mi treba. Znači, razumeš da ima par aspekata. Jedno je da sluša nekoga drugoga i da konvertivno to prevodi u tekst, nakon toga da iz teksta, iz nemačkog, prevodi u engleski. Također u drugom smeru, da sluša mene na engleskom i prevodi u tekst, i onda nakon toga prevodi iz engleskog teksta u nemački. Sve to mi treba. Koji aspekti rade sa translate local i tako dalje.”
00:29
ChatGPT said:
Translate Locally ti neće baš odraditi sve automatski u realnom vremenu jer je to offline alat za prevođenje teksta. Za tvoj scenario, ti bi kombinovao alate: Whisper bi slušao i pravio tekst, a onda bi Translate Locally preveo taj tekst. No, ti bi morao „ručno“ povezati te korake. Ako želiš sve automatski, morao bi da napraviš neku aplikaciju koja spaja Whisper i neki API za prevođenje u realnom vremenu.

You said:
“Translate locally. Šta tačno, tačno, tačno radi aplikacija.”
00:07
ChatGPT said:
Translate Locally je aplikacija koja koristi modele za mašinsko prevođenje direktno na tvom uređaju, bez potrebe za internetom. Dakle, kada imaš tekst, on ga prevodi sa jednog jezika na drugi lokalno, bez slanja podataka u cloud. Ne radi slušanje ili glas, već samo tekstualni input. U suštini, dobiješ offline prevodilac za tekst, ali moraš sam da obezbediš transkripciju ako ti je potreban glas.

You said:
“Koliko su to kvalitetni i koliko su kvalitetni modeli, koji su to modeli i koliko su kvalitetni nasprav, naprimjer, OpenAI, API-a ili Google Translate-a?”
00:08
ChatGPT said:
Modeli koje Translate Locally koristi dolaze iz otvorenih projekata, poput Marian NMT-a ili Opus-MT-a. Oni su pristojni, ali obično zaostaju za najmodernijim modelima poput OpenAI ili Google Translate-a, pogotovo kad je reč o vrlo specifičnom ili idiomatskom jeziku. Njihova prednost je privatnost i offline rad, ali preciznost i tečnost su generalno bolji kod velikih cloud servisa.

You said:
Transcript Unavailable
00:01
ChatGPT said:
Nema na čemu! Ako ti zatreba još nešto ili imaš dodatnih pitanja, slobodno se javi. Srećno sa projektom!

You said:
“Tata, mama i tata.”
00:01
ChatGPT said:
Naravno, slobodno pitaj kad god ti nešto padne na pamet. Tu sam da pomognem kad zatreba. Srećno sa svime što planiraš!

You said:
Transcript Unavailable
00:00
ChatGPT said:
Drago mi je! Ako ti kasnije opet nešto zatreba, tu sam. Do tada, želim ti uspešan rad na svemu što radiš!

You said:
“Uzevši u obzir realni prevod, dakle da mi u realnom vremenu prevodi reći ili bar na nevou rečenica”
00:11
ChatGPT said:
Da, real

You said:
“Kako može BISPR to da radi?”
00:04
ChatGPT said:
Whisper radi tako što prima audio

You said:
“I da u isto vreme, ne prekidaj me, i da u isto vreme kada se prevodi da prikazuje znači ili reč po reč i da onda koriguje dok ne stigne cijela rečenica ili da prevodi cijelu rečenicu i da prikazuje to, da kažemo, sto više u realnom vremenu, a u isto vreme da koristi da kažemo OpenAI, API da prevodi, čak nekada da nešto pojednostavljuje, sumira, šta već hodno ja već odlučim svoje aplikacije, kako bi to sve izgledalo u varijanti TITON-a i sad me konkretno zanima za implementaciju, da mi kažeš malo detalje, znači kako VISPER da mogu da instaliram, kako u realnom vremenu mogu da primam podatke od njega kakav API bi mogao da se pravi, da li već postoji ili ja nešto moram, da li postoje neki open source code, kako bi onda u realnom vremenu mogu da to prostređujem OpenAI-u da on u realnom vremenu to isto prevodi ili da zadefektujem kraj rečenice i tek onda prevodim da bih smanjio broj”
01:05
ChatGPT said:
Whisper možeš

You said:
“Transakcija i plaćanje, znači to me sve zanima I kako bi to bilo implementirano jednostavno ili u Pythonu ili u TypeScriptu, znači uporedi mi dve opcije.”
00:11
ChatGPT said:
U suštini, oba jezika mogu da urade posao. U Pythonu bi ti bilo lakše jer Whisper API i OpenAI API već imaju dobro razvijene klijente. Jednostavno čitaš audio u segmentima, Whisper transkribuje deo po deo, a ti po recenici ili bloku šalješ OpenAI API-ju na prevod. Plaćanje je isto – OpenAI naplaćuje po tokenima. U TypeScriptu bi bilo slično, ali bi ti trebala neka biblioteka za audio obradu. Suština je ista: čitaš audio, transkribuješ, prevodiš u koracima, i prikazuješ. Python je možda brži za razvoj zbog postojećih alata.

You said:
“Znači nisi mi odgovorila na nivou implementacije, znači detaljnije. E, prosto ovako kratko muljamo, pričamo. Ozbiljno mi rec, detaljno. Kako bih instalirao Whisper? Kako bih koristio API? Šta dobijam od API-a? Šta dobijam za Whisper? Znači, kako se kačim ako imam preko Soundflower ili čegakodveć imam zvuk? Znači, konkretno, kako uzimam taj zvuk? Zašto ja to moram u pipeline-u da uzimam? Ako Whisper to već radi ili on ne radi, on samo prijma zvuk. Ako on samo prijma, kako uzimam iz Soundflower-a? Kako posređujem Whisper-u itd.? Kako uzijem iz Whisper-a? Kako to ide sve u realnom vremenu? Da li imaju neke, kakve implementacije? Da li su eventovi? Da li nisu? Kako pumpam? Da li imaju callback-ovi? Sve te detalje da mi kažete. Da budeš lenja, pa samo malo blu, blu, blu, blu. Kratko, nemojmo tako. Dakle, detaljno. I kako onda to posređujem preko OpenAI-a? I kakav bi OpenAI bio API da bi to u realnom streamu išlo itd.? Detaljno.”
01:08
ChatGPT said:
Naravno, idemo detaljno. Prvo, Whisper model instaliraš u Python okruženju pomoću paketa kao što je OpenAI Whisper. Tvoj audio signal (recimo iz Soundflowera) uzimaš kroz neki audio library, npr. PyAudio. Svaki mali segment audio signala šalješ Whisperu za transkripciju. Whisper vraća tekstualne delove koje ti, recimo po završenoj rečenici, prosleđuješ OpenAI prevodilačkom API-ju. Taj API prima tekst i vraća prevedeni tekst. Tvoj kod u petlji ili asinhronim pozivima uzima transkript, čeka prevod i ispisuje. Dakle, sve ide u asinhronom ciklusu – audio segment, Whisper tekst, OpenAI prevod, i tako u krug.

You said:
“Da li je WISPRT ili neki drugi alat, mogu da koristim da identifikujem kada je kraj rečenice, jer smisao teksta čak i WISPRT, a pogotovo prevod, zavisi naravno od celine.”
00:14
ChatGPT said:
Da, Whisper vraća transkript segment po segment i obično detektuje kraj rečenice. Svaki segment ima oznaku vremena i interpunkciju. Dakle, možeš osloniti logiku na Whisperov kraj rečenice, pa tek tada šalješ prevod. Time smanjuješ broj poziva i čuvaš smisao. Ako ti treba još preciznije, možeš i sam proveravati interpunkciju ili dužinu segmenta pre slanja prevoda.

You said:
“A ako želim da identifikujem glasove, naprimer ko priča od govornika, kakava bi bila tu procedura workflow-u? Kao prvo, ako razumem, mora da se neki način istrenira da je to jedan glas i drugi, a onda nakon toga da se označavaju i anotiraju segmenti zvuka, a onda naravno i teksta koji je čiji. Da li ima neki preprocesor, i koji je, da li vizper to radi, itd.”
00:33
ChatGPT said:
Whisper sam po sebi ne prepoznaje ko govori, već samo transkribuje. Da identifikuješ govornike, treba ti model za diarizaciju. Postoje alati poput PyAnnotate ili pyAudioAnalysis koji se koriste za diarizaciju. Tada bi workflow bio: prvo audio podeliš na segmente po govornicima (diarizacija), pa te segmente šalješ Whisperu za transkripciju. Na osnovu diarizacije znaš ko je govorio, pa možeš označiti i tekst. To je poseban korak pre Whisper transkripcije.


You said:
“Da li si sigurna zaista da je taj predoset pravilan? Ja koliko razumem, u tom slučaju bih smanjio dinamiku realnog vremena, jer bih morao čekati da on prevede i tu bih trebao biti duži segment, a tek onda da zaključim tvoje prevo i onda već gubim realnu dinamiku vremena.”

You said:
“Ti si rekla da prvo koristim dijarizaciju da statam ko priča, pa tek onda whisper da razumem, da konvertujem i prevedem u tekst. A ja te pitam da li je to pravijen odrednosad, ili bi bilo modrije da se prvo koristi whisper, a onda ili parvalno sa tim, ili nakon toga da se koristi dijarizacija da se razume tekst, jer u tom slučaju će sam prevod moći realnije i brže da se prikaže nego da čekam na dijarizaciju. Da sam u pravu? Da si pogrešila ili ne?”
00:35
ChatGPT said:
Potpuno te razumem. Ako želiš bržu dinamiku, onda ima smisla prvo koristiti Whisper da odmah dobiješ tekst, pa zatim raditi diarizaciju paralelno ili posle toga. Na taj način prevod bi mogao da ide brže i prirodnije, bez nepotrebnog čekanja. Dakle, bila je greška što sam obrnula redosled.

You said:
“Koliko je brz Visper model, ako želim da procesiram svuk na Macbook M1 Pro, koliko bih mogao paralelno audio tolkova procesirati u tekstu?”
00:19
ChatGPT said:
Na M1 Pro, Whisper obično može obraditi govor otprilike u realnom vremenu ili čak brže, zavisno od veličine modela i dužine audio zapisa. Recimo, sa manjim modelima, mogao bi obraditi i više paralelnih tokova, možda 4 do 6 istovremeno, dok s većim modelima, recimo medium ili large, možda 2 do 3 toka. Naravno, tačan broj zavisi od dužine audio materijala i modela koji koristiš, ali okvirno, možeš očekivati solidnu paralelizaciju.

You said:
“Nije mi jasno zašto dužine materijala ako ja u realno vremeno dajem pomade audio.”
00:06
ChatGPT said:
Zato što dužina materijala ipak utiče na ukupno trajanje obrade. Ako procesiraš male delove u realnom vremenu, svakako će ići glatko. Ali kad se ti delovi gomilaju, ako ih ima puno paralelno, onda ukupna brzina obrade zavisi i od toga koliko ih se nakupilo. Što je više audio tokova paralelno, to će i ukupni pritisak na procesor biti veći, pa realna paralelizacija ima svoja ograničenja.

You said:
“Si me srećne i pričao.”
00:01
ChatGPT said:
Naravno! U suštini, ako deliš audio u manjim komadima,

You said:
“DALL·E na zadnjoj verziji Mac OS-a mogu da rutiram smerovan izlaz iz neke aplikacije kao što je Zoom u Soundflower ili neku sličnu open source aplikaciju i da je nakon toga preuzimam u mnom Python kodu koji je prosleđio u Whisper a u isto vreme da imam drugi kanal na primjer mikrofon sa mojim slušalica koji će isto moći da se prima i preuzimo Pythonu ali naravno to su dva posebna toka i to su dve posebne sesije ali mainframes ali možda paralelno kao prvo da radi to i da li mogu primjerno iz aplikacije kao što je Zoom da preuzimam zvuk tako što u Zoomu podesim izlaz zvuk, zvučnik na neki od tih open source virtualnih zvučnika i da je onda preusmerim u mikrofon, virtualni ulaz i da je primim u svoj aplikaciji.”
01:07
ChatGPT said:
Da, možeš! Na macOS-u i danas možeš da koristiš alatke poput Soundflower ili BlackHole. Izlaz iz Zoom-a možeš postaviti na taj virtuelni izlaz. Zatim taj virtuelni izlaz preusmeravaš kao ulaz u svoj Python kod. Paralelno, možeš drugi kanal, poput mikrofona slušalica, isto tako usmeriti u drugi Whisper proces. Dakle, oba toka možeš istovremeno procesirati, jer su to odvojene sesije i nezavisni audio kanali. Sve je izvodljivo!

You said:
“Zato što ja više volim da programiram web interface u TypeScriptu, znači backend da radim API u TypeScriptu Šta bi bilo mudro ako želim da napravim neku jednostavnu web aplikaciju koja prikazuje paralelno ta dva ulaza i konverziju Znači da ih prikazuje na frontendu koji bi bio implementiran u React ili Vue Ali poziva API backenda koji je u stvari veza sa cijelom mojim aplikacijom Visper i tako dalje Ako bih napravio Visper deo u Pythonu i preuzmenja zvuka u Pythonu Da li mi je lakše da pravim onda REST API ili tako nešto u Pythonu Ili da napravim cel taj Python kao neki mikroservis na koji će da se kači TypeScript i onda konvertuje, prijima, obrađuje i obezbeđuje REST API za frontend Znači da su me dve razne, jedna da je Python REST API direktno, a druga da je TypeScript REST API Potencijalno da on poziva OpenAI, to je lakše da se implementira u TypeScriptu A Python bude samo mikroservis koji prijima i procesira zvuk u tekst i nakon toga postojeće kao mikroservis”
01:35
ChatGPT said:
Ako si već navikao da ti TypeScript bude glavni backend jezik, elegantnije je da zadržiš REST API u TypeScript-u. Tada bi Python bio lagan mikroservis, samo za audio obradu, i TypeScript bi ga pozivao kad zatreba. Na taj način zadržavaš konzistentan API sloj, lakše je održavati, a OpenAI pozive možeš direktno integrisati u TypeScript. Tako ostaješ dosledan, a Python deo se lako skalira kao specijalizovani procesor.

You said:
“Uzevši uopset da Python treba imati realnu komunikaciju u realnom vremenu sa TypeScriptom i prosveđujeti neprestano samo AMU, odnosno prema TypeScriptu podatke, kakav mekanizam komunikacije između Python i TypeScript bi bio najefikasniji Analiziramo drugu opciju, najbrži za implementaciju i koji cilj protopola i koja bi to slušalju koristila”
00:38
ChatGPT said:
Ako ti je efikasnost ključna, WebSocket-i su odlični za komunikaciju u realnom vremenu, jer su dvosmerni i niskog kašnjenja. Python može da koristi biblioteke poput FastAPI za WebSocket server, a TypeScript frontend lako se kači na te tokove. To je veoma fluidno za real-time. Ako želiš bržu implementaciju, REST API bi bio jednostavniji jer je poznat i lako ga je postaviti, ali tada šalješ podatke u diskretnim koracima umesto neprekidnog toka. Dakle, WebSocket-i su ti idealni za kontinuirani prenos, dok je REST najbrži za početak, ali manje fluidan za real-time.

You said:
“Čekaj, nisam razumala, zašto bi FrontEnd TypeScript komunicirao sa Pythonom?”
00:06
ChatGPT said:
Imaš pravo! Ako ti je TypeScript backend taj koji rukovodi, frontend bi komunicirao s njim. Python bi bio „u pozadini“ i TypeScript bi pozivao Python mikroservis za obradu zvuka. Dakle, frontend i

You said:
“Češćari ponovno kažu, taj će biti pozivo koji, taj će biti emotiva, taj će biti scripta.”
00:05
ChatGPT said:
Upravo tako! TypeScript backend bi imao glavnu ulogu. On bi pozivao Python mikroservis kad treba obraditi zvuk i dobiti transkript. Dakle, frontend šalje zahteve TypeScript backendu, a on posredstvom REST API-ja ili WebSocket-a komunicira s Python-om. Na kraju, TypeScript backend vraća rezultate frontendu, držeći sve pod svojom kontrolom.

You said:
“Odlično, sad se rezovamo.”
00:01
ChatGPT said:
Drago mi je da sad ima smisla! Ako ti još nešto padne na pamet ili zatreba dodatna razrada, tu sam. Samo polako, sve se lepo uklapa korak po korak.

You said:
Transcript Unavailable
00:01
ChatGPT said:
Drago mi je! Ako bude još nedoumica ili ti zatreba nešto konkretno, samo se javi. Uvek sam tu da pomognem, a ti nastavi polako i smireno da gradiš svoj sistem. Sjajno ti ide!

You said:
“Bye.”
00:00
ChatGPT said:
Nema na čemu! Uživaj u svom projektu, a kad god ti nešto zatreba – tu sam. Srećno s daljim koracima!

