import { IntentLink } from "../../../components/IntentLink";
import { DiscDiagram } from "./DiscDiagram";
import { CdGuideContents } from "./CdGuideContents";

export function EstonianContent() {
	return (
		<>
			<p>
				Kaks CD-d võivad kanda sama albumi nime, kasutada sama
				kaanepilti ja olla sama vöötkoodiga, aga pärineda eri
				väljaannetest. Vahe võib peituda plaadi keskel olevas pisikeses
				kirjas. Teinekord on kood veidi erinev, kuid eraldi väljaandest
				rääkimiseks pole põhjust.
			</p>
			<p>
				Selleks tasub lahus hoida kolm küsimust: milline väljaanne sul
				on, kuidas see konkreetne plaat valmistati ja milline heli sinna
				salvestati. See juhend aitab kõigi kolmega. Alustame plaadi
				lugemisest ja jõuame maatriksikoodide, IFPI-koodide ning
				Discogsi kirjete võrdlemiseni.
			</p>

			<div className="cd-layout">
				<CdGuideContents locale="et" />
				<div className="cd-sections">
					<h2 id="quick-start">
						Kui tahad lihtsalt teada, milline plaat sul on
					</h2>
					<ol>
						<li>
							Võta plaat karbist välja. Märgi üles plaadil ja
							ümbrisel olevad katalooginumbrid ning vöötkood.
						</li>
						<li>
							Vaata plaadi siseringi. Kirjuta maha kogu
							maatriksikood ja otsi eraldi mõlemat IFPI-koodi.
						</li>
						<li>
							Leia vöötkoodi või katalooginumbri järgi võimalikud
							väljaanded. Ava konkreetse väljaande leht.
						</li>
						<li>
							Võrdle lugusid, plaadi trükki, ümbrist,
							maatriksikoodi ja SID-koode. Ainult kaanepildist ei
							piisa.
						</li>
						<li>
							Kui mõni oluline detail ei klapi, jäta vaste
							esialgseks. Puuduv teave ja vastuolu on eri asjad.
						</li>
					</ol>
					<p>
						Kõige kasulikum harjumus on kirjutada plaadilt nähtav
						info üles enne otsingut. Muidu on lihtne lugeda
						ebaselgest märgist just see täht või number, mida
						esimene leitud kirje pakub.
					</p>

					<h2 id="how-cds-work">Kuidas heli plaadile mahub?</h2>
					<p>
						Tavaline audio-CD ehk CD-DA sisaldab digitaalset heli
						PCM-kujul. Helilaine väärtus esitatakse korrapäraste
						ajavahemike järel arvuna. CD puhul salvestatakse kummagi
						stereokanali kohta 44 100 sämplit sekundis ja iga sämpli
						jaoks kasutatakse 16 bitti. Monosalvestisel võib mõlemas
						kanalis olla sama heli.{" "}
						<a href="https://datatracker.ietf.org/doc/rfc9639/">
							FLAC-i vormingukirjeldus RFC 9639
						</a>{" "}
						toob sama kombinatsiooni CD-heli näitena.
					</p>
					<div
						className="cd-table"
						role="region"
						aria-label="Audio-CD põhiandmed"
						tabIndex={0}
					>
						<table>
							<thead>
								<tr>
									<th scope="col">Näitaja</th>
									<th scope="col">Tähendus</th>
								</tr>
							</thead>
							<tbody>
								<tr>
									<th scope="row">44,1 kHz</th>
									<td>
										44 100 sämplit sekundis kummagi kanali
										kohta.
									</td>
								</tr>
								<tr>
									<th scope="row">16 bitti</th>
									<td>
										Ühe sämpli jaoks 65 536 võimalikku
										arvväärtust.
									</td>
								</tr>
								<tr>
									<th scope="row">Kaks kanalit</th>
									<td>Vasak ja parem kanal.</td>
								</tr>
								<tr>
									<th scope="row">1411,2 kbit/s</th>
									<td>
										Heli bitikiirus: 44 100 × 16 × 2 bitti
										sekundis.
									</td>
								</tr>
							</tbody>
						</table>
					</div>
					<p>
						See bitikiirus kirjeldab heli ennast. Plaadil kulub
						lisaruumi veaparandusele ja juhtinfole. Samuti ei
						tähenda 44,1 kHz, et CD esitaks kuni 44,1 kHz sagedusega
						heli: see arv näitab, kui sageli helisignaali väärtust
						kirjeldatakse.
					</p>
					<h3>Mida laser tegelikult loeb?</h3>
					<p>
						Pressitud CD andmerada on üks pikk spiraal, mida mängija
						loeb seest väljapoole. Infrapunalaseri lainepikkus on
						ligikaudu 780 nm. Pinnas on mikroskoopilised süvendid ja
						nende vahele jäävad alad, inglise keeles <i>pits</i> ja{" "}
						<i>lands</i>. Nende vaheldumine muudab lugemispeasse
						tagasi jõudvat valgussignaali.
					</p>
					<p>
						Levinud seletus „süvend on üks ja tasane ala null” on
						liiga lihtne. Salvestusraja kodeeringus tähistab
						üleminek süvendi ja tasase ala vahel ühte ning ülemineku
						puudumine nulli. Need on juba kodeeritud andmed, mitte
						otse muusika bitid. EFM-kodeering muudab andmed optikale
						sobivaks mustriks. Neid füüsilisi põhimõtteid kirjeldab{" "}
						<a href="https://ecma-international.org/wp-content/uploads/ECMA-130_2nd_edition_june_1996.pdf">
							ECMA-130
						</a>
						; see on CD-ROM-i standard, mitte audio-CD Red Booki
						asendus.
					</p>
					<p>
						Lugemisel taastatakse sellest mustrist heliandmed.
						CIRC-veaparandus kasutab lisainfot ja andmete
						läbipõimimist, et osa lugemisvigu parandada. Kui andmeid
						enam taastada ei saa, võib mängija neid hinnanguliselt
						asendada, heli vaigistada või takerduda. Veaparandus ja
						puuduva heli asendamine pole sama asi: esimesel juhul
						saab tagasi õiged andmed, teisel juhul tuleb mängijal
						puuduvat oletada. Seetõttu võib kriimuline plaat mängida
						probleemideta, kuid puhas välimus ei tõesta vigadeta
						lugemist.
					</p>
					<p className="cd-source-ref">
						Veaparandusest:{" "}
						<a href="https://www.worldradiohistory.com/Archive-Company-Publications/Philips-Technical-Review/80s/Philips-Technical-Review-1982.pdf">
							Philips Technical Review, 1982
						</a>
						. Kuidas helikoopiat kontrollida, selgitab{" "}
						<a href="https://www.accuraterip.com/">AccurateRip</a>
						.
					</p>
					<p>
						Loetud heliandmed muudab digitaal-analoogmuundur ehk DAC
						elektriliseks analoogsignaaliks. Võimendi ja kõlarid või
						kõrvaklapid teevad selle kuuldavaks.
					</p>
					<h3>Miks audio-CD ja MP3-plaat pole sama?</h3>
					<p>
						Audio-CD-l on kindla ülesehitusega helirajad, mitte WAV-
						või MP3-failid. MP3-plaat on andmeplaat, millel asuvad
						failid. Selle kuulamiseks peab mängija oskama vastavaid
						faile avada. Kui kirjutad MP3-failidest tavalise
						audio-CD, teisendatakse need CD helivormingusse, kuid
						varem kadudega pakkimisel eemaldatud teave sellest
						tagasi ei tule.{" "}
						<a href="https://helpguide.sony.net/has/mhc-v02/v1/en/contents/TP0002095058.html">
							Sony mängija juhend
						</a>{" "}
						eristab audio-CD-sid ja MP3-faile sisaldavaid
						andmeplaate.
					</p>
					<p>
						Täismõõdus audio-CD-ga seostatakse tavaliselt umbes
						74–80 minutit muusikat. Pikemaid plaate on olemas, aga
						sobivus kõigi mängijatega pole enesestmõistetav. Näiteks{" "}
						<a href="https://www.memory-tech.co.jp/guidance/cd/uhqcd/">
							Memory-Tech
						</a>{" "}
						eristab oma UHQCD tootmistingimustes tagatud mänguaega
						ja pikemaid eritellimusi. Tooriku pakendil olev „700 MB”
						kirjeldab andmeplaadi mahtu. Seda ei saa võtta
						audio-CD-le mahtuvate WAV-failide suuruse ülempiirina.
					</p>
					<p>
						Heliraja sektor mahutab 2352 baiti heliandmeid. Tavalise
						Mode 1 andmeraja sektoris jääb failide jaoks 2048 baiti,
						sest osa ruumist kulub lisainfole ja täiendavale
						veakaitsele. Seepärast väljendatakse sama plaadi
						muusika- ja failimahtu eri arvudega. Neid vorminguid
						kirjeldab{" "}
						<a href="https://cdrdao.sourceforge.net/cdrdao.html">
							cdrdao juhend
						</a>
						.
					</p>

					<h2 id="making-a-cd">
						Üks sõna, kaks eri tööd: masterdamine
					</h2>
					<p>
						Heli masterdamisel valmistatakse salvestis avaldamiseks
						ette: muudetakse vajaduse korral kõlapilti ja
						helitugevust ning vaadatakse, kuidas lood üksteise
						kõrval kõlavad. Tehases tähendab masterdamine aga ka
						tootmise aluseks oleva füüsilise masteri valmistamist.
						Need tööd võivad toimuda eri ettevõtetes ja eri ajal.
					</p>
					<p>
						Tavapärasel CD paljundamisel valmistatakse klaasmasteri
						abil metallist tootmistööriistad, mille järgi vormitakse
						plastist plaadid. Lisatakse peegeldav kiht, kaitsekiht
						ja trükk.{" "}
						<a href="https://www.sonydadc.com/productsandservices/manufacturing">
							Sony DADC tootmisülevaade
						</a>{" "}
						kirjeldab laseriga mustri loomist, niklist tööriistu ja
						survevalu. Heli masterdamise ja plaadi paljundamise
						vahet selgitab ka{" "}
						<a href="https://www.discmakers.com/resources/cd-faq">
							Disc Makers
						</a>
						.
					</p>
					<p className="cd-callout">
						<strong>
							Uus klaasmaster ei tõesta uut helimasterit.
						</strong>{" "}
						Sama digitaalset heli saab kasutada eri partiide
						tootmiseks. Samuti ei ütle koodis olev sõna „mastering”,
						kes albumi kõla kujundas.
					</p>

					<h2 id="disc-map">Kust koode otsida?</h2>
					<DiscDiagram locale="et" />
					<p>
						Alusta keskava ümbrusest ja liigu väljapoole. Otsi nii
						läbipaistvasse plasti vormitud märke kui ka peegelpinnal
						olevat kirja. Kõik koodid ei pruugi olla ühel küljel või
						sama nurga all loetavad. Vaata ka plaadi trükiga poolt.
					</p>
					<p>
						<strong>Maatriksikood</strong> on tootmisega seotud
						märgistus, mille järgi saab plaate omavahel võrrelda.
						See võib sisaldada katalooginumbrit meenutavat osa,
						tellimuse numbrit, tootja nime või logo ning lisamärke.
						Tootjad kasutavad eri koodisüsteeme. Kui konkreetse
						tootja süsteem pole teada, ei tasu numbrite tähendust
						lihtsalt oletada.
					</p>
					<p>
						Discogsis on selle välja nimi{" "}
						<strong>Matrix (Runout)</strong>. See ühisnimetus hõlmab
						ka vinüülplaate, mille sisemisel alal on
						väljajooksusoon. CD puhul otsid siseringi märgistust,
						mitte vinüüliga samasugust soont.
					</p>

					<h2 id="identifiers">Milline number mida näitab?</h2>
					<div
						className="cd-table"
						role="region"
						aria-label="CD-l ja ümbrisel olevad tunnused"
						tabIndex={0}
					>
						<table>
							<thead>
								<tr>
									<th scope="col">Tunnus</th>
									<th scope="col">Milleks sellest abi on?</th>
									<th scope="col">
										Mida see üksi ei tõesta?
									</th>
								</tr>
							</thead>
							<tbody>
								<tr>
									<th scope="row">Katalooginumber</th>
									<td>Plaadifirma väljaande leidmine.</td>
									<td>
										Täpset tootmispartiid või ühe eksemplari
										vanust.
									</td>
								</tr>
								<tr>
									<th scope="row">Vöötkood, EAN või UPC</th>
									<td>
										Kiire otsing ja võimalike vastete
										leidmine.
									</td>
									<td>
										Üht kindlat pressi ega tootmisriiki.
									</td>
								</tr>
								<tr>
									<th scope="row">Maatriksikood</th>
									<td>
										Tootmisandmete ja variantide võrdlemine.
									</td>
									<td>
										Tootmiskuupäeva ilma tootja
										koodisüsteemi tundmata.
									</td>
								</tr>
								<tr>
									<th scope="row">Mastering SID</th>
									<td>
										Tootmismasteri valmistamisel kasutatud
										seadme tuvastamine.
									</td>
									<td>
										Helimasterdaja nime või ainulaadset
										heliversiooni.
									</td>
								</tr>
								<tr>
									<th scope="row">Mould SID</th>
									<td>
										Plaadi vormimisega seotud tootmisinfo.
									</td>
									<td>Iga plaadi eraldi seerianumbrit.</td>
								</tr>
								<tr>
									<th scope="row">ISRC</th>
									<td>Salvestise tuvastamine.</td>
									<td>
										Konkreetset albumiümbrist või CD
										väljaannet.
									</td>
								</tr>
								<tr>
									<th scope="row">Disc ID</th>
									<td>
										Lugude paigutuse järgi andmebaasivastete
										otsimine.
									</td>
									<td>
										Et vaste saab olla ainult üks kindel
										väljaanne.
									</td>
								</tr>
								<tr>
									<th scope="row">℗ ja ©</th>
									<td>
										Õigustega seotud teave ja aastaarvud.
									</td>
									<td>
										Millal sinu eksemplar tehases valmis.
									</td>
								</tr>
							</tbody>
						</table>
					</div>
					<p>
						Katalooginumbri ja maatriksi vahet kirjeldavad{" "}
						<a href="https://support.discogs.com/hc/en-us/articles/360005006614-Database-Guidelines-4-Label-Catalog-Number">
							Discogsi katalooginumbrite reeglid
						</a>
						.{" "}
						<a href="https://isrc.ifpi.org/faqs">
							IFPI selgituse järgi
						</a>{" "}
						tähistab ISRC salvestist, mitte füüsilist toodet.{" "}
						<a href="https://musicbrainz.org/doc/Disc_ID">
							MusicBrainz märgib
						</a>
						, et sama Disc ID võib esineda mitmel väljaandel.
					</p>
					<p>
						Karbil võib leiduda veel <code>LC</code>-märgis (
						<i>Label Code</i>), autoriõiguste ühingu nimi ning
						levitus- või hinnakood. Kirjuta needki üles, kuid hoia
						maatriksikoodist ja katalooginumbrist eraldi.
					</p>

					<h2 id="sid-codes">Mida IFPI-koodid tähendavad?</h2>
					<p>
						SID tähendab <i>Source Identification Code</i>. IFPI ja
						Philipsi süsteem võeti kasutusele 1994. aastal.{" "}
						<strong>Mastering SID</strong> algus on tavaliselt{" "}
						<code>IFPI L…</code> ja see seostub tootmismasteri
						valmistamise seadmega.
						<strong> Mould SID</strong> ehk vormi SID-kood seostub
						plaadi valmistamiseks kasutatud vormiga. Üks ja sama
						kood võib seega leiduda väga erinevatel albumitel.
					</p>
					<p>
						IFPI järel on tavaliselt neli või viis märki. Mastering
						SID algustäht <code>L</code> kuulub nende hulka.
					</p>
					<p>
						Algne{" "}
						<a href="https://www.illustrated-db-discography.nl/forum/lists/pics/0318/sid-code-implementation-guide.pdf#page=7">
							IFPI/Philipsi juhend
						</a>{" "}
						käsitleb ka salvestatavaid ja ülekirjutatavaid plaate.
						Ainuüksi IFPI-märgistuse põhjal ei saa seetõttu
						otsustada, et plaat on pressitud audio-CD.
					</p>
					<p>
						Koodide kasutuselevõtt oli järkjärguline. Kui sa
						IFPI-koodi ei leia, ei saa sellest järeldada, et plaat
						on kindlasti valmistatud enne 1994. aastat. Kood võib
						olla raskesti nähtav või konkreetsel plaadil puududa.
						Samuti ei näita IFPI-kood albumi ilmumisaastat ega
						kinnita selle ametlikku päritolu.
					</p>
					<p>
						Tootja leidmiseks võrdle kogu maatriksit ja loe vastava
						ettevõtte kohta kogutud infot. SID-koodide loend on
						abivahend, mitte lõplik tõend: seadmed võivad liikuda
						ühe ettevõtte käest teise kätte. Seda tuletavad meelde
						ka{" "}
						<a href="https://support.discogs.com/hc/en-us/articles/360005054893-Database-Guidelines-5-Barcodes-Identifiers">
							Discogsi tunnuste sisestamise reeglid
						</a>
						.
					</p>

					<p>
						Klaasmasteri valmistamise ja plaatide vormimisega võivad
						tegelda eri ettevõtted. Discogsi märgete{" "}
						<i>Glass Mastered At</i> ja
						<i> Pressed By</i> kasutamiseks peab olema teada,
						millise töö ettevõte tegi. Ümbrise üldine{" "}
						<i>Manufactured By</i> ei pruugi näidata, millises
						tehases plaat valmis. Rolle selgitab{" "}
						<a href="https://support.discogs.com/hc/en-us/articles/360005006614-Database-Guidelines-4-Label-Catalog-Number">
							Discogsi ettevõtete ja katalooginumbrite juhend
						</a>
						.
					</p>

					<h2 id="reading-the-matrix">
						Kuidas pisikest kirja lugeda?
					</h2>
					<p>
						Hoia plaati servast ja keskavast. Proovi külje pealt
						langevat valgust ning tumedat või heledat ühevärvilist
						tausta. Pööra plaati aeglaselt. Telefoniga tehtud
						lähivõte aitab, kuid kui peegeldus osa teksti varjab,
						tee mitu pilti eri nurkade alt. Läbipaistvas plastis
						olev kood võib ilmuda nähtavale alles teatud nurga alt.
					</p>
					<ol>
						<li>
							Kirjuta kogu tekst maha. Jäta alles sidekriipsud,
							punktid, kaldkriipsud, tärnid ja muud nähtavad
							märgid.
						</li>
						<li>
							Vaata eraldi üle <code>0/O</code>,{" "}
							<code>1/I/l</code>, <code>5/S</code> ja{" "}
							<code>8/B</code>. Kui pole kindel, märgi kahtlus oma
							märkmetesse.
						</li>
						<li>
							Pane maatriks ja mõlemad SID-koodid eraldi
							väljadele. Väike kõrvalolev number ei pruugi olla
							maatriksi põhiosa.
						</li>
						<li>
							Kui kiri on peegelpildis, märgi see üles. Hoia alles
							ka muutmata foto.
						</li>
						<li>
							Mitme plaadiga komplekti puhul tee iga plaadi kohta
							oma kirje. Ära kombineeri eri plaatide koode.
						</li>
					</ol>
					<p>
						„Ei kontrollinud”, „ei suutnud lugeda” ja „kontrollisin,
						koodi pole” tähendavad eri asju. Ära kopeeri puuduvaid
						koode oma märkmetesse internetist leitud kirje järgi.
						Siis kaoks võimalus hiljem kontrollida, mida sinu
						plaadil tegelikult näha oli.
					</p>

					<h2 id="finding-your-release">
						Kuidas Discogsist õige väljaanne leida?
					</h2>
					<p>
						Discogsi <strong>Master Release</strong> koondab sama
						teose eri väljaandeid. See ei tähista ühte kindlat CD-d
						ega kinnita, et kõigil sinna koondatud plaatidel on sama
						helimaster. Oma kogu jaoks vajad konkreetset{" "}
						<strong>Release</strong>-kirjet. Seda vahet selgitab{" "}
						<a href="https://support.discogs.com/hc/en-us/articles/360005055493-Database-Guidelines-16-Master-Release">
							Discogsi Master Release’i juhend
						</a>
						.
					</p>
					<h3>1. Kogu kõigepealt lihtsad tunnused</h3>
					<p>
						Märgi üles esitaja, pealkiri, plaadifirma,
						katalooginumbrid, vöötkood, plaatide arv ja lugude
						loend. Vaata, kas lisalood, muudetud lugude järjekord
						või lisatud DVD välistavad osa vastetest juba enne
						väikeste koodide uurimist.
					</p>
					<h3>2. Otsi mitut moodi</h3>
					<p>
						Alusta vöötkoodist või katalooginumbrist. Kui vasteid on
						palju, lisa otsingusse albumi nimi. Proovi seejärel
						maatriksi eripärast osa. Väga pikk täpne päring võib
						vaste peita, kui keegi on sisestanud mõne märgi
						teistmoodi või jätnud osa koodist lisamata.
					</p>
					<h3>3. Võrdle ka fotosid</h3>
					<p>
						Vaata plaadi enda trükki, tagaümbrist, karbi seljal
						olevat teksti ja brošüüri. Kui olemas, vaata üle ka
						karbi ümber käiv obi-riba ja muud lisalehed. Muudetud
						firmalogo või erinev autoriõiguste tekst võib olla
						kasulikum vihje kui tuttav kaanepilt.
					</p>
					<h3>4. Võrdle tunnuseid komplektina</h3>
					<p>
						Maatriks, mastering SID ja mould SID peavad pärinema
						samalt plaadilt. Kui kirjes on mitu varianti, vaata
						igaühe tunnuseid koos. Vastasel juhul võid kogemata luua
						kombinatsiooni, mida ühegi eksemplari peal tegelikult
						pole.
					</p>
					<h3>5. Otsusta, mida saad tõendada</h3>
					<p>
						Täielik vaste on tugevam kui sarnasus. Samas ei tähenda
						tühi andmebaasiväli, et sinu plaadi kood oleks vale.
						Kirje võib olla lihtsalt poolik. Kui kõik muu klapib ja
						erineb üks väike tootmismärgis, uuri kõigepealt, kas see
						kuulub sama väljaande variantide hulka.
					</p>
					<p>
						Kui kindlat vastet ei teki, salvesta fotod ja võimalikud
						kirjed ning jäta tulemus lahtiseks. Pole midagi halba
						selles, kui tulemus on „ei ole veel kindlaks tehtud”.
						See on parem kui vale kirje, mille põhjal hakkad hiljem
						plaati hinnastama või müüma.
					</p>

					<h2 id="worked-example">Näide: kolm sarnast kirjet</h2>
					<p>
						<strong>Järgnev näide on välja mõeldud.</strong> Album,
						plaadifirma ja koodide kombinatsioonid on loodud ainult
						selle näite jaoks ega tähista siin päris tehaseid.
						Oletame, et sul on Example Recordsi album
						<i> Night Bus</i>, katalooginumbriga{" "}
						<code>EXM-042</code>. Plaadil on kümme lugu ja sinine
						trükk. Tagaümbrisel seisab ℗ ja © kõrval 1991.
						Siseringist loed:
					</p>
					<ul>
						<li>
							Maatriks: <code>EXM-042 02</code>
						</li>
						<li>
							Mastering SID: <code>IFPI LZ99</code>
						</li>
						<li>
							Mould SID: <code>IFPI Z901</code>
						</li>
					</ul>
					<p>
						Leiad kolm sama vöötkoodi ja katalooginumbriga kirjet.
						Kõige vanema aastaarvuga kirje valimise asemel võrdled
						neid oma plaadiga.
					</p>
					<div
						className="cd-table"
						role="region"
						aria-label="Väljamõeldud näide väljaannete võrdlemisest"
						tabIndex={0}
					>
						<table>
							<thead>
								<tr>
									<th scope="col">Kirje</th>
									<th scope="col">Kirjes olev info</th>
									<th scope="col">Mida järeldada?</th>
								</tr>
							</thead>
							<tbody>
								<tr>
									<th scope="row">A</th>
									<td>
										Kümme lugu, sinine trükk, maatriks{" "}
										<code>EXM-042 01</code>. SID-koode pole
										sisestatud.
									</td>
									<td>
										Sarnane, aga maatriksi erinevus ja
										puuduv info vajavad selgitust.
									</td>
								</tr>
								<tr>
									<th scope="row">B</th>
									<td>
										Kümme lugu, sinine trükk, maatriks{" "}
										<code>EXM-042 02</code>, mastering{" "}
										<code>LZ99</code>, mould{" "}
										<code>Z902</code>.
									</td>
									<td>
										Kõige tõenäolisem vaste. Kontrolli, kas
										erinev vormi SID-kood on sama väljaande
										variant.
									</td>
								</tr>
								<tr>
									<th scope="row">C</th>
									<td>
										Kaksteist lugu ja punane trükk, kuid
										maatriks ning mõlemad SID-koodid
										klapivad.
									</td>
									<td>
										Sisu ja välimus on vastuolus. Koodidest
										üksi ei piisa.
									</td>
								</tr>
							</tbody>
						</table>
					</div>
					<p>
						Kirjet B tasub lähemalt uurida. Kui ümbris, ettevõtete
						nimed ja muud tunnused klapivad, võib sinu{" "}
						<code>Z901</code> olla seni lisamata variant. A-d ei saa
						kinnitada lihtsalt sellepärast, et kirje aastaarv tundub
						sobiv. C puhul tuleb välja selgitada, kas kirjes on viga
						või on näiteks plaat ja ümbris omavahel segi läinud.
					</p>
					<p>
						1991. aasta ei saa selle näite puhul olla sinu
						IFPI-koodidega plaadi tootmisaasta: SID-süsteem tuli
						hiljem. Millisel hilisemal aastal plaat valmistati, jääb
						siiski teadmata. Mõistlik märkus oleks: „Tõenäoliselt
						kirje B; kontrollitud tunnused klapivad, välja arvatud
						vormi SID-koodi lõpp. Täpne tootmisaeg teadmata.”
					</p>

					<h2 id="dates-and-first-pressings">
						Millal plaat tegelikult välja anti?
					</h2>
					<p>
						Albumi ilmumisaasta, konkreetse väljaande ilmumisaeg ja
						sinu eksemplari tootmisaeg võivad olla kolm eri asja. ℗
						viitab helisalvestise õigustele; © võib käia kujunduse
						ja muu väljaandega seotud materjali kohta. Vanad
						aastaarvud võivad hilisemal väljaandel alles jääda.
						Seepärast ei loe{" "}
						<a href="https://support.discogs.com/hc/en-us/articles/360005055093-Database-Guidelines-8-Release-Date">
							Discogsi ilmumisaja juhend
						</a>{" "}
						algse salvestise aastat automaatselt iga uue väljaande
						aastaks.
					</p>
					<p>
						Ka „esimene press” vajab täpsustust. Esimene kogu
						maailmas? Esimene Jaapanis? Albumi esimene CD, kuigi
						vinüül ilmus aastaid varem? Või ühe kordusväljaande
						esimene tootmispartii? Kui selle väite eest küsitakse
						lisaraha, peab olema selge, millist neist mõeldakse ja
						kuidas seda eksemplari järgi kontrollida.
					</p>
					<p>
						Lühendid ja koodilõpud nagu <code>01</code>,{" "}
						<code>1A1</code> või
						<code> M1S1</code> ei tähenda kõigi tootjate puhul üht
						ja sama. Ilma vastava tehase süsteemi tundmata ei saa
						neist välja lugeda esimest pressi. Mõne tootja nime või
						aadressi ajalugu võib aidata ajavahemikku kitsendada.
						„Mitte enne seda aastat” on aga teine väide kui „ilmus
						sel aastal”.
					</p>
					<p>
						Maatriksisse kodeeritud kuupäev võib näidata
						tootmismasteri, mitte konkreetse plaadi valmistamise
						aega. Sama masteri ja metallosade järgi võidi plaate
						teha hiljemgi. Tootmismaterjalide säilitamist
						kirjeldavad näiteks{" "}
						<a href="https://www.keyproduction.co.uk/knowledge/supplying-masters-and-artwork/">
							Key Production
						</a>{" "}
						ja{" "}
						<a href="https://www.discmakers.com/terms/">
							Disc Makers
						</a>
						. Seega ei pruugi ka õigesti loetud kuupäev olla sinu
						eksemplari tootmiskuupäev.
					</p>
					<h3>Tootmisriik ja müügiturg</h3>
					<p>
						<a href="https://support.discogs.com/hc/en-us/articles/360005006754-Database-Guidelines-7-Country">
							Discogsi Country-väli
						</a>{" "}
						näitab, millise turu jaoks väljaanne ilmus. Saksamaal
						valmistatud plaat võib olla mõeldud mujal müümiseks.
						Vöötkoodi algus ei lahenda seda küsimust:{" "}
						<a href="https://support.gs1.org/support/solutions/articles/43000734188">
							GS1 selgitab
						</a>
						, et prefiks ei näita toote valmistamise riiki. Ka
						autoriõiguste ühingu nimi ei näita üksi, millisele
						turule väljaanne mõeldud oli.
					</p>

					<h2 id="variants-and-releases">
						Millal on vaja eraldi Discogsi kirjet?
					</h2>
					<p>
						Eristatav kujundus, sisu või tootja võib tähendada
						eraldi väljaannet. Tavaline tootmiserinevus ei vaja
						automaatselt uut kirjet. Discogsi{" "}
						<a href="https://support.discogs.com/hc/en-us/articles/360005006334-Database-Guidelines-1-General-Rules">
							üldreeglid
						</a>{" "}
						nõuavad uue väljaande lisamisel füüsilise eksemplari
						olemasolu. Ainult teise veebilehe piltidest ja oletusest
						ei piisa. Selgita erinevus nii, et ka teine inimene
						saaks seda oma plaadil kontrollida.
					</p>
					<p>
						Kirjes olev <strong>Variant 1</strong> ei tähenda
						esimest tootmispartiid. See on viis ühe sisestatud
						tunnuste komplekti märkimiseks. Variandi
						järjekorranumber andmebaasis ei tõesta tootmisjärjekorda
						ega paremat heli.
					</p>
					<p>
						Kui sinu plaat on sama väljaande seni lisamata
						tootmisvariant, lisa olemasolevasse kirjesse selle
						maatriks ja SID-koodid ühe komplektina. Järgi seniseid
						kirjeldusi ja variantide numeratsiooni; ära kirjuta
						teise eksemplari koode üle. Selgita lisamise märkustes,
						mida oma plaadilt kontrollisid. Kui erinevus võib
						viidata teisele tootjale või tootmistellimusele, vaata
						ettevõtte profiili ja küsi andmebaasifoorumist. Täpsem
						juhis on{" "}
						<a href="https://support.discogs.com/hc/en-us/articles/360005054893-Database-Guidelines-5-Barcodes-Identifiers">
							Discogsi tunnuste lisamise reeglites
						</a>
						.
					</p>
					<p>
						Hoia lahus ka <i>reissue</i>, <i>repress</i> ja{" "}
						<i>remaster</i>. Esimene tähendab kordusväljaannet.
						Märgistuse <i>repress</i> kasutamiseks peab Discogsi
						reeglite järgi olema alust väita, et kasutati algset
						tootmismasterit. Kumbki ei tähenda iseenesest muudetud
						heli. Tavalisele karbile hiljem lisatud promo- või
						poekleeps ei loo samuti automaatselt uut väljaannet.
						Täpsemad piirid on kirjas{" "}
						<a href="https://support.discogs.com/hc/en-us/articles/360005006654-Database-Guidelines-6-Format">
							Discogsi formaadireeglites
						</a>
						.
					</p>

					<h2 id="pressed-or-cdr">
						Kas see on pressitud CD või CD-R?
					</h2>
					<p>
						Pressitud plaadil on muster vormitud plastisse. CD-R-il
						muudab kirjutuslaser värvainest kihti; CD-RW kasutab
						materjali, mille optilist olekut saab korduvalt muuta.
						Nende ehitust võrdleb{" "}
						<a href="https://www.clir.org/pubs/reports/pub121/sec3/">
							NIST-i ja CLIR-i juhend
						</a>
						. Kõik need võivad sisaldada audio-CD vormingus heli.
					</p>
					<p>
						Audio-CD vorming ei taga veel sobivust iga mängijaga.
						CD-RW kuulamiseks peab mängija seda plaaditüüpi toetama.
						Ka CD-R-i puhul tasub sobivus mängija juhendist üle
						vaadata.{" "}
						<a href="https://www.sony.com/electronics/support/articles/00009285">
							Sony juhend
						</a>{" "}
						juhib tähelepanu ka sellele, et lõpetamata
						kirjutusseansiga plaati ei pruugi mängija ära tunda.
					</p>
					<p>
						Alakülje toon, salvestatud ala nähtav piir või tooriku
						märgistus võivad aidata. Ükski neist ei asenda ülejäänud
						tunnuste kontrolli. CD-R võib olla korraliku trükiga ja
						müüdud täiesti ametlikult. Samuti ei tõesta hõbedane
						pind, et plaat on pressitud või autori loal avaldatud.
					</p>
					<p>
						Sobiv plaadilugeja ja tarkvara võivad lugeda
						salvestatava plaadi
						<strong> ATIP</strong>-infot ehk{" "}
						<i>Absolute Time in Pregroove</i>. See puudutab
						toorikut, näiteks selle mahtu ja tootmisinfot, mitte
						sellele kirjutatud albumi ametlikkust. Tunnuse tausta
						selgitab{" "}
						<a href="https://qpxtool.sourceforge.io/glossar.html">
							QPxTooli sõnastik
						</a>
						. Kui seade seda infot ei väljasta, ei saa tulemust
						pidada tõendiks, et tegu on pressitud plaadiga.
					</p>
					<p>
						Kui eelistad pressitud CD-sid, küsi müüjalt seda otse.
						„Ametlik väljaanne”, „tehases trükitud” ja „pressitud
						CD” on eri väited. Väikese tiraažiga ametlik väljaanne
						võib olla just CD-R. See võib sinu eelistustega sobida
						või mitte, aga formaadi järgi ei saa seda võltsinguks
						kuulutada.
					</p>

					<h2 id="pressing-and-sound">
						Kas eri pressid kõlavad erinevalt?
					</h2>
					<p>
						Seda tuleb kontrollida heli põhjal. Maatriks võib anda
						põhjuse kahte plaati võrrelda, aga ei ütle, kas kasutati
						teist lähteallikat, muudeti sageduste tasakaalu või
						tõsteti helitugevust. Ka sõna „remastered” ei ütle,
						kumba versiooni sina eelistaksid.
					</p>
					<p>
						Kahe plaadi heliandmeid tuleb võrrelda sama alguspunkti
						järgi. Kui õigesti loetud PCM-sämplid on identsed ja
						esitamisel on vaja sama töötlust, jõuavad samasse
						helisüsteemi samad andmed. Plaatide kujundus, päritolu
						ja väärtus kogujale võivad endiselt erineda.
					</p>
					<h3>Mida kontrollitud koopia näitab?</h3>
					<p>
						Plaadi arvutisse kopeerimist nimetatakse sageli
						rippimiseks. Lugemisvigu kontrolliv programm proovib
						probleemsed kohad üle lugeda ja tulemuse kohta infot
						anda. Näiteks{" "}
						<a href="https://www.exactaudiocopy.de/features-of-eac/">
							Exact Audio Copy
						</a>{" "}
						toetab lugemislogisid ja CUE-faile. Hoia alles logi ning
						olulised seaded. Lihtsalt lõpuni jõudnud kopeerimine ei
						kinnita veel, et kõik loeti õigesti.
					</p>
					<p>
						<a href="https://www.accuraterip.com/">AccurateRip</a>{" "}
						võrdleb loetud heli teiste kasutajate tulemustega.
						Kokkulangev tulemus annab lisakinnitust, et kontrollitud
						heli on õigesti loetud. Vaste puudumine ei tähenda
						automaatselt vigast plaati: andmebaasis võib see
						versioon lihtsalt puududa.
					</p>
					<p>
						<a href="https://cue.tools/wiki/CTDB">
							CUEToolsi andmebaas CTDB
						</a>{" "}
						võimaldab samuti koopiat kontrollida ja osa vigu
						parandada. Selle kontroll ei hõlma näiteks esimese loo
						eel peituvat heli ega päris kõiki sämpleid plaadi
						alguses ja lõpus. Kumbki teenus ei vaata sinu brošüüri
						ega maatriksit. Tulemus annab infot loetud heli kohta,
						kuid ei kinnita müüja väidet, et tegemist on haruldase
						esmapressiga.
					</p>
					<p>
						<a href="https://www.xiph.org/flac/features.html">
							FLAC on kadudeta
						</a>
						: failist saab taastada samad heliandmed, mis sinna
						kodeeriti. Säilita algne koopia enne helitugevuse
						muutmist või muud töötlust. CUE-fail aitab hoida infot
						lugude piiride, pauside ja indeksite kohta; fotod
						säilitavad andmed, mida heli ise ei sisalda.
					</p>
					<p>
						Võrdluses arvesta ka plaadilugeja lugemisnihkega (
						<i>offset</i>) ja lugude piiridega. Kahe väljaande
						võrdsed tiputasemed ei tõesta veel identset heli.
						Erinevad salvestised võivad jõuda sama maksimumini.
						Helitugevuse või dünaamilise ulatuse mõõtmine on vaid
						üks osa võrdlusest. Kuulamisvõrdluseks sea mõlemad
						versioonid võimalikult sama valjuks, et eelistus ei
						tuleks lihtsalt helitugevuse erinevusest.
					</p>

					<h2 id="special-cases">Erandid, millest tasub teada</h2>
					<h3>CD-Text, peidetud lood ja andmerajad</h3>
					<p>
						Plaadi sisukord ehk TOC kirjeldab lugude paigutust. See
						ei ole albumi täielik andmebaasikirje. Valikuline
						CD-Text võib sisaldada lugude ja esitajate nimesid, kuid
						arvuti võib need ka internetist võtta. Õigesti kuvatud
						pealkiri ei tõesta seetõttu väljaannet. Lugude vahel või
						esimese loo ees võib leiduda heli. Viimast nimetatakse
						HTOA-ks, <i>Hidden Track One Audio</i>; tavaline lugude
						kaupa kopeerimine võib selle vahele jätta. Neid
						plaadistruktuuri osi käsitleb{" "}
						<a href="https://libcdio.github.io/libcdio.html">
							libcdio juhend
						</a>
						.
					</p>
					<p>
						Enhanced CD või CD Extra võib sisaldada lisaks muusikale
						arvutis avatavat sisu. Ainult helifailide salvestamine
						ei säilita sel juhul kogu väljaannet. Sony selgitab CD
						Extra võimalusi{" "}
						<a href="https://www.sonymusic.co.jp/page/support_spec">
							oma formaadiülevaates
						</a>
						. Ära käsitle andmerada helirajana.
					</p>
					<h3>Pre-emphasis</h3>
					<p>
						Mõnel CD-l on kõrgeid sagedusi enne plaadile
						salvestamist võimendatud. Esitamisel tuleb seda
						tasakaalustada vastupidise töötlusega, mille nimi on{" "}
						<i>de-emphasis</i>. Ilma selleta võib koopia kõlada
						liiga teravalt. Ainult kuulmise järgi seda siiski
						kindlaks ei tee. Vastav märgistus võib olla nii plaadi
						sisukorras kui ka loo alamkoodis ning kõik programmid ei
						kontrolli mõlemat. Seda erinevust selgitab{" "}
						<a href="https://forum.dbpoweramp.com/forum/dbpoweramp/cd-ripper/329709-does-the-ripper-show-pre-emphasis">
							dBpowerampi arendaja
						</a>
						. Vaata, mida sinu kopeerimisprogramm tuvastab ja kas
						esitusprogramm rakendab vajalikku töötlust. Kui üks
						programm märgistust ei leia, ei pruugi sellest veel
						piisata. Säilita algne koopia ning tee töödeldud
						kuulamisfail eraldi. Käsud märgistuse kontrollimiseks
						ja heli töötlemiseks leiad{" "}
						<a href="https://amiaopensource.github.io/ffmprovisr/#cd-emph-check">
							ffmprovisri juhendist
						</a>
						.
					</p>
					<h3>HDCD, SACD, SHM-CD ja teised tähised</h3>
					<div
						className="cd-table"
						role="region"
						aria-label="CD-de ja eriformaatide erinevused"
						tabIndex={0}
					>
						<table>
							<thead>
								<tr>
									<th scope="col">Tähis</th>
									<th scope="col">Mida kontrollida?</th>
								</tr>
							</thead>
							<tbody>
								<tr>
									<th scope="row">HDCD</th>
									<td>
										16-bitises helis on lisajuhtinfo.
										Tavaline esitus ja HDCD-dekodeerimine
										võivad anda erineva tulemuse; plaat ei
										salvesta tavalist 20-bitist PCM-i.
									</td>
								</tr>
								<tr>
									<th scope="row">SACD</th>
									<td>
										Eraldi formaat. SACD-kihi lugemiseks on
										vaja sobivat mängijat.
									</td>
								</tr>
								<tr>
									<th scope="row">Hybrid SACD</th>
									<td>
										Sisaldab ka tavalises CD-mängijas
										loetavat CD-kihti. Kontrolli, kas
										väljaanne on tõesti hübriid.
									</td>
								</tr>
								<tr>
									<th scope="row">SHM-CD</th>
									<td>
										Teistsuguse plastmaterjaliga valmistatud
										CD. Töötab tavalises CD-mängijas.
									</td>
								</tr>
								<tr>
									<th scope="row">UHQCD</th>
									<td>
										CD tootmisviisi tähis. Ei muuda plaati
										iseenesest teistsuguseks helivorminguks.
									</td>
								</tr>
								<tr>
									<th scope="row">Blu-spec CD / CD2</th>
									<td>
										CD tootmistehnoloogia, mitte
										Blu-ray-plaat.
									</td>
								</tr>
								<tr>
									<th scope="row">SHM-SACD</th>
									<td>
										SHM ei tähenda, et olemas on tavaline
										CD-kiht. Vaata konkreetse plaadi
										formaati.
									</td>
								</tr>
							</tbody>
						</table>
					</div>
					<p>
						HDCD-töötlust kirjeldab{" "}
						<a href="https://ffmpeg.org/ffmpeg-filters.html#hdcd">
							FFmpeg
						</a>
						. Tootjate selgitused:{" "}
						<a href="https://www.sony.com/electronics/support/articles/00031263">
							Sony SACD kohta
						</a>
						,{" "}
						<a href="https://www.universal-music.co.jp/international/kamijake/cat/shmcd/">
							Universal SHM-CD kohta
						</a>
						,{" "}
						<a href="https://www.memory-tech.co.jp/guidance/cd/uhqcd/">
							Memory-Tech UHQCD kohta
						</a>{" "}
						ja{" "}
						<a href="https://www.sonymusic.co.jp/page/support_spec">
							Sony Music Blu-spec CD2 kohta
						</a>
						. Ainuüksi materjal või tootmisviis ei tõesta, et
						kasutatud on uut helimasterit või et plaat kõlab
						paremini.
					</p>

					<h2 id="condition-and-authenticity">
						Kas plaat on originaal ja kas seda saab veatult lugeda?
					</h2>
					<p>
						Need on kaks eri küsimust. Originaalplaat võib olla
						kahjustatud; loata koopia võib mängida probleemideta.
						Hea trükk, IFPI-kood, vöötkood või edukas helikontroll
						ei kinnita üksinda ametlikku päritolu. Ka seisukorda
						kirjeldades hoia lahus „näeb puhas välja”, „mängis
						lõpuni” ja „helikoopia kontrollitud”.
					</p>
					<p>
						Võrdle plaati teadaoleva ametliku väljaandega: teksti,
						logosid, paigutust, maatriksi ehitust, lugusid ja
						kaasasolevaid materjale. Vaata ka seda, kust eksemplar
						pärit on. Ebatavaliselt halb trükk või veider kood võib
						anda põhjust uurimiseks, kuid mõne väikese plaadifirma
						päris väljaanne ongi tagasihoidlikult tehtud.
					</p>
					<p>
						Kalli ostu puhul küsi müügil oleva eksemplari fotosid,
						mitte albumi üldist tootepilti. Kui plaat ja ümbris ei
						klapi, ära vali lihtsalt seda osa, mis toetab soovitud
						tulemust. Karbis võib olla teise väljaande plaat või
						brošüür. Pane see kirjeldusse kirja.
					</p>
					<h3>Hoidmine ja puhastamine</h3>
					<p>
						Hoia plaati servast ja keskavast, pane see pärast
						kasutamist karpi ning väldi kuumust ja otsest
						päikesevalgust. Vajadusel puhasta pehme ebemevaba lapiga
						keskelt serva poole. Ära nühi mööda ringjoont. Servast
						hoidmist ja keskelt serva poole puhastamist soovitab ka{" "}
						<a href="https://www.archives.gov/preservation/holdings-maintenance/machine-readable">
							USA rahvusarhiiv
						</a>
						. Säilitustingimusi käsitleb{" "}
						<a href="https://www.clir.org/pubs/reports/pub121/sec5/">
							NIST-i ja CLIR-i juhend
						</a>
						.
					</p>
					<p>
						Hoolt vajab ka trükiga külg: CD andmekiht on selle
						lähedal. Pinna puhastamine ei paranda lagunevat
						peegeldavat kihti. Kõigile plaatidele ühist eluiga
						lubada ei saa. Väärtusliku või raskesti asendatava
						plaadi puhul tasub säilitada nii kontrollitud helikoopia
						kui ka väljaande tunnuste fotod.
					</p>

					<h2 id="collection-checklist">
						Mida enda kogu jaoks kirja panna?
					</h2>
					<p>
						Hea kirje võimaldab hiljem aru saada, millist eksemplari
						sa kontrollisid ja millest järeldus tuli. Selleks sobib
						ka lihtne tekstifail järgmiste väljadega.
					</p>
					<pre>
						<code>{`Esitaja / album:
Plaadifirma:
Katalooginumbrid ja nende asukohad:
Vöötkood:
Formaat / plaatide arv:
Lood ja lisamaterjal:
Pakend / brošüür / obi / kleepsud:

Plaat 1
Maatriks:
Mastering SID:
Mould SID:
Muud märgised:
Loetamatud või kontrollimata kohad:

Võimalik Discogsi kirje:
Mis klapib:
Mis erineb või puudub:
Järeldus ja selle kindlus:
Fotod:
Helikoopia ja lugemislogi:`}</code>
					</pre>
					<p>
						Kasuta järeldusena näiteks „väljaanne ja variant
						kinnitatud”, „väljaanne sobib, variant vajab
						täpsustamist” või „mitu võimalikku vastet”. Kui hiljem
						selgub midagi uut, saad kirjet parandada ilma algseid
						tähelepanekuid kaotamata.
					</p>
					<p>
						Maatriksikoodist on kõige rohkem kasu koos plaadi ja
						ümbrise teiste tunnustega. Minu kogus olevaid
						väljaandeid saad vaadata{" "}
						<IntentLink href="/physical-media">
							plaadiriiulilt
						</IntentLink>
						.
					</p>

					<section
						className="post-sources cd-sources"
						aria-labelledby="sources"
					>
						<h2 id="sources">Allikad ja edasilugemine</h2>
						<p>
							Allikalingid on vastavate selgituste juures. Näites
							toodud väljamõeldud plaadi asemel saad samamoodi
							uurida enda oma. Konkreetse tehase koodisüsteem võib
							vajada veel eraldi uurimist.
						</p>
						<ul>
							<li>
								<a href="https://www.illustrated-db-discography.nl/forum/lists/pics/0318/sid-code-implementation-guide.pdf#page=7">
									IFPI ja Philips: SID Code Implementation
									Guide
								</a>{" "}
								— algdokumendi koopia; tootmiskoodide eesmärk ja
								ülesehitus.
							</li>
							<li>
								<a href="https://support.discogs.com/hc/en-us/articles/360005054893-Database-Guidelines-5-Barcodes-Identifiers">
									Discogs: Barcodes &amp; Identifiers
								</a>{" "}
								— tunnuste sisestamine ja tootjate määramise
								piirid.
							</li>
							<li>
								<a href="https://support.discogs.com/hc/en-us/articles/360005006334-Database-Guidelines-1-General-Rules">
									Discogs: General Rules
								</a>{" "}
								— eraldi väljaanded ja füüsilisel eksemplaril
								põhinev teave.
							</li>
							<li>
								<a href="https://www.clir.org/pubs/reports/pub121/">
									NIST/CLIR: Care and Handling of CDs and DVDs
								</a>{" "}
								— ehitus, kahjustused ja hoidmine.
							</li>
							<li>
								<a href="https://ecma-international.org/wp-content/uploads/ECMA-130_2nd_edition_june_1996.pdf">
									ECMA-130
								</a>{" "}
								— CD-ROM-i füüsiline ülesehitus ja salvestusraja
								kodeering.
							</li>
							<li>
								<a href="https://libcdio.github.io/libcdio.html">
									GNU libcdio juhend
								</a>{" "}
								— rajad, indeksid, alamkanalid ja CD-Text.
							</li>
							<li>
								<a href="https://cue.tools/wiki/CTDB">
									CUEToolsi andmebaasi juhend
								</a>{" "}
								— helikontrolli võimalused ja piirangud.
							</li>
						</ul>
					</section>
				</div>
			</div>
		</>
	);
}
