import { IntentLink } from "../../../components/IntentLink";
import { firstPost, networkPost } from "../../../data/writing";
import { shelfHeading, shelfRetry } from "../../../lib/homeTerminal";
import { translator, type Locale } from "../../../lib/i18n";
import { SITE_SOURCE_URL } from "../../../lib/site";
import { articleMetadata, BlogArticle } from "../BlogArticle";

export const getMetadata = (locale: Locale) =>
	articleMetadata(networkPost, locale);

// Keep code references reproducible as the homepage changes.
const source =
	SITE_SOURCE_URL + "/blob/a0b9946753685b87a01edc8a684a2abdd4ebd7d8/src/";

export function NetworkPost({ locale }: { locale: Locale }) {
	const t = translator(locale);
	const heading = shelfHeading(locale);
	const retry = shelfRetry(locale);
	return (
		<BlogArticle post={networkPost} longRead locale={locale}>
			<p>
				{t(
					`If you open the page source for my homepage and search for “${heading}”, you’ll find it. Pick an album under that heading and search for its title. Chances are you won’t find it anywhere in the file.`,
					`Kui avad mu eestikeelse avalehe lähtekoodi ja otsid sealt teksti „${heading}“, leiad selle üles. Vali nüüd mõni selle pealkirja all olev album ja otsi lähtekoodist selle nime. Tõenäoliselt ei leia sa seda kusagilt.`
				)}
			</p>
			<p>
				{t(
					"That’s a useful way to take this site apart. Where did the album come from, and how much of the page would still work if the shelf went down?",
					"Siit on hea alustada, kui tahad aru saada, kuidas mu leht töötab. Kust see album siis tuli? Ja kui palju lehest töötaks edasi, kui plaadiriiul üles ütleks?"
				)}
			</p>
			<p>
				<IntentLink href="/network">
					{t(
						"Follow a visit step by step →",
						"Vaata sammhaaval, kuidas leht avaneb →"
					)}
				</IntentLink>
			</p>
			<h2>{t("Who added the www?", "Kust tuli aadressi ette www?")}</h2>
			<p>
				{t(
					"Say you open",
					"Oletame, et avad tühja vahemäluga brauseris aadressi"
				)}{" "}
				<code>https://nigol.ee/</code>
				{t(
					" in a fresh browser. Before asking for a page, the browser needs an address for ",
					". Enne kui brauser saab lehte küsida, peab ta teadma, millisele IP-aadressile nimi "
				)}
				<code>nigol.ee</code>
				{t(
					". A DNS resolver can often answer from its cache. If it has to start from scratch, it can ask a root server where to find the servers for ",
					" viitab. Sageli leiab DNS-i resolver vastuse oma vahemälust. Kui tuleb alustada päris algusest, saab ta juurnimeserverilt küsida, kus asuvad "
				)}
				<code>.ee</code>
				{t(
					", ask those where to find the ones for ",
					" nimeserverid. Neilt saab ta omakorda küsida domeeni "
				)}
				<code>nigol.ee</code>
				{t(
					", and follow the answer to an IP address.",
					" nimeserverite aadressid ja sealt juba otsitava IP-aadressi."
				)}
			</p>
			<p>
				{t(
					"So why does the address bar end up saying",
					"Miks on siis lõpuks aadressiribal kirjas"
				)}{" "}
				<code>www.nigol.ee</code>
				{t(
					"? I checked both addresses separately. These are the parts of the responses that give it away.",
					"? Tegin mõlemale aadressile eraldi päringu. Vastustest on näha, mis juhtus."
				)}
			</p>
			<figure className="post-trace">
				<figcaption>
					{t(
						"Selected HTTP responses · 18 Dec 2026",
						"Väljavõtted HTTP vastustest · 18. detsember 2026"
					)}
				</figcaption>
				<dl>
					<div>
						<dt>GET nigol.ee/</dt>
						<dd>308 Permanent Redirect</dd>
					</div>
					<div>
						<dt>Location</dt>
						<dd>https://www.nigol.ee/</dd>
					</div>
					<div>
						<dt>GET www.nigol.ee/</dt>
						<dd>200 OK · HTML</dd>
					</div>
					<div>
						<dt>x-vercel-cache</dt>
						<dd>HIT</dd>
					</div>
				</dl>
			</figure>
			<p>
				{t("The", "Olekukood")} <code>308</code>{" "}
				{t(
					"is an HTTP redirect. The browser reads the new address from the",
					"tähendab HTTP püsivat ümbersuunamist. Brauser loeb uue aadressi päiseväljalt"
				)}{" "}
				<code>Location</code>{" "}
				{t(
					"header and requests that URL. A DNS alias on its own would leave the original name in the address bar.",
					"ja teeb sellele päringu. Kui kasutaksin üksnes DNS-i aliast, jääks aadressiribale algne nimi."
				)}
			</p>
			<p>
				{t(
					"There’s a reason I care about the certificate on the short name even though it only sends you somewhere else. For that first HTTPS request, the browser has to set up a secure connection using TLS and check that the server can prove its identity for",
					"Miks mulle lühema aadressi sertifikaat üldse korda läheb, kui see aadress sind ainult edasi suunab? Juba esimese HTTPS-päringu jaoks peab brauser looma TLS-ühenduse ja kontrollima, kas server suudab tõendada oma õigust esindada domeeni"
				)}{" "}
				<code>nigol.ee</code>
				{t(
					". If that check fails, you can get a certificate warning before the browser ever sees my redirect. A perfectly good certificate for ",
					". Kui kontroll ebaõnnestub, võid saada sertifikaadihoiatuse juba enne, kui brauser ümbersuunamiseni jõuab. Ainuüksi domeeni "
				)}
				<code>www.nigol.ee</code>{" "}
				{t(
					"alone wouldn’t help.",
					"kehtivast sertifikaadist siin abi ei oleks."
				)}
			</p>
			<h2>
				{t(
					"My name is already in the HTML",
					"Mu nimi on juba HTML-is olemas"
				)}
			</h2>
			<p>
				{t(
					"Vercel serves this site through its content delivery network. In the example above,",
					"Minu leht jõuab sinuni Verceli sisuedastusvõrgu kaudu. Ülaltoodud näites tähendab"
				)}{" "}
				<code>HIT</code>{" "}
				{t(
					"means Vercel had a cached response for the homepage. Next.js builds the HTML when I deploy the site. It already contains the heading with my name, the links to my profiles and four empty spaces for album covers.",
					"seda, et avalehe vastus oli Verceli vahemälus olemas. Kui avaldan lehe uue versiooni, koostab Next.js selle HTML-i. Seal on juba pealkiri minu nimega, lingid mu profiilidele ja neli tühja kohta albumikaante jaoks."
				)}
			</p>
			<p>
				{t(
					"The browser can start turning that HTML into a tree of elements as the bytes arrive. It uses the stylesheets to work out how much space the elements need and where to draw them. There’s enough information to put my name on screen while the records are still missing.",
					"Brauser saab hakata HTML-ist elemendipuud koostama juba siis, kui esimesed baidid kohale jõuavad. Stiililehtede järgi arvutab ta välja, kui palju ruumi iga element vajab ja kuhu see paigutada. Sellest piisab, et mu nimi ekraanile ilmuks, kuigi plaate veel pole."
				)}
			</p>
			<h2>{t("The 400 pixels that matter", "Miks just 400 pikslit?")}</h2>
			<p>
				{t(
					"On a phone, you might read the introduction and leave through one of my links without ever getting close to the shelf. I’d rather save you the trip to the catalogue in that case.",
					"Telefonis võid mu tutvustuse läbi lugeda ja mõne lingi kaudu edasi minna, jõudmata kordagi riiuli lähedale. Sel juhul pole mõtet su brauseril plaadikogu andmeid küsida."
				)}
			</p>
			<p>
				{t(
					"Once the JavaScript runs, an",
					"Kui JavaScript käivitub, hakkab riiuli asukohta jälgima"
				)}{" "}
				<code>IntersectionObserver</code>
				{t(" watches the shelf section. In ", ". Failis ")}
				<a href={source + "components/HomeShelf.tsx"}>
					HomeShelf.tsx
				</a>{" "}
				{t("I’ve set", "määrasin parameetri")} <code>rootMargin</code>{" "}
				{t("to", "väärtuseks")} <code>400px</code>
				{t(
					". That gives the browser a head start. The section can still be 400 pixels below the bottom of the window when the request goes out. On a tall monitor it might qualify immediately.",
					". Nii saab brauser väikese edumaa. Päring võib teele minna juba siis, kui riiul on veel 400 pikslit brauseriakna alumisest servast allpool. Kõrgel ekraanil võib see juhtuda kohe lehte avades."
				)}
			</p>
			<p>
				{t("The response from", "Aadressilt")}{" "}
				<a href="/api/collection-preview">
					<code>/api/collection-preview</code>
				</a>{" "}
				{t(
					"contains the format counts and up to four album entries. Each entry includes an image address. The browser still has to fetch or reuse the actual artwork. If you see the titles but one cover is missing, I’d look at that image request first.",
					"saab brauser plaatide arvu formaadi kaupa ja kuni nelja albumi andmed. Iga albumi juures on kaanepildi aadress. Pildi enda peab brauser eraldi alla laadima või oma vahemälust võtma. Kui pealkirjad on näha, aga üks kaas on puudu, vaataksin kõigepealt just selle pildi päringut."
				)}
			</p>
			<h2>
				{t(
					"Two different things get cached",
					"Mida vahemällu salvestatakse?"
				)}
			</h2>
			<p>
				{t(
					"The preview response carries",
					"Riiuli eelvaate vastuses on päis"
				)}{" "}
				<code>Cache-Control: private, no-store</code>
				{t(
					". That tells HTTP caches, including the browser’s, to leave this response out of storage. The server can still reuse the ",
					". See ütleb HTTP-vahemäludele, sealhulgas brauseri omale, et seda vastust ei tohi salvestada. Server võib aga kuni minuti jooksul kasutada vastuste koostamiseks samu "
				)}
				<a href={source + "lib/publishedCollection.ts"}>
					{t("published catalogue", "avaliku plaadikogu")}
				</a>{" "}
				{t(
					"for up to a minute when it prepares the answer.",
					"andmeid."
				)}
			</p>
			<p>
				{t(
					"Why make that distinction? Suppose I take a record off the public shelf. If the homepage kept its own cached list of four albums, it could keep showing a cover after the catalogue had already dropped it. Instead, the server picks the covers from the same list it uses for the collection. An open tab can still show an old cover until it asks again.",
					"Miks see vahe loeb? Oletame, et võtan ühe plaadi avalikult riiulilt ära. Kui avaleht hoiaks vahemälus eraldi nelja albumi nimekirja, võiks seal endiselt näha plaati, mida kataloogis enam pole. Praegu valib server kaanepildid samast nimekirjast, mida kasutab plaadikogu leht. Juba avatud brauserikaardil võib vana pilt siiski jääda nähtavale järgmise päringuni."
				)}
			</p>
			<p>
				{t(
					"One other decision happens on the server. My",
					"Serveris tehakse veel üks valik. Näiteks"
				)}{" "}
				<IntentLink href={firstPost.path}>
					{t(
						"three copies of the same album",
						"ühe ja sama albumi kolm eksemplari"
					)}
				</IntentLink>{" "}
				{t(
					"can add three to the count and only take up one space on the homepage. I count the copies first, then pick covers from distinct albums.",
					"lähevad arvesse kolme plaadina, aga võtavad avalehel ainult ühe koha. Kõigepealt loen eksemplarid kokku ja alles siis valin välja eri albumite kaaned."
				)}
			</p>
			<h2>
				{t(
					"Try it with the shelf unplugged",
					"Proovi, mis juhtub, kui riiul ei tööta"
				)}
			</h2>
			<p>
				{t("Open the", "Ava brauseri arendustööriistad ja mine")}{" "}
				<IntentLink href="/">{t("homepage", "avalehele")}</IntentLink>
				{t(
					" with your browser’s developer tools open. In the Network panel, filter for ",
					". Sisesta võrgupäringute vahekaardi (Network) filtrisse "
				)}
				<code>collection-preview</code>
				{t(
					". Reload and scroll towards the shelf. Open the response and compare its ",
					". Laadi leht uuesti ja keri riiuli poole. Ava päringu vastus ja võrdle massiivi "
				)}
				<code>covers</code>{" "}
				{t(
					"array with the records on screen.",
					"sisu ekraanil olevate plaatidega."
				)}
			</p>
			<p>
				{t(
					`If your browser supports request blocking, block that one URL and reload. You should still see the profile and be able to follow the links. The shelf gets a “${retry}” button. Unblock the request and press it. The covers should come back without a second request for the homepage itself.`,
					`Kui brauser lubab päringuid blokeerida, blokeeri ainult see aadress ja laadi leht uuesti. Profiil peaks endiselt näha olema ja lingid töötama. Riiulile ilmub nupp „${retry}“. Eemalda blokeering ja vajuta nuppu. Kaanepildid peaksid tagasi ilmuma, ilma et brauser peaks avalehte ennast uuesti küsima.`
				)}
			</p>
			<p>
				{t(
					"That’s the test I want this page to pass. If you came here looking for my GitHub, a problem with my record collection shouldn’t get in your way.",
					"Just selle katse peab mu leht läbima. Kui tulid siia mu GitHubi profiili otsima, ei tohiks tõrge plaadikogu laadimisel sind takistada."
				)}
			</p>
			<section className="post-sources" aria-labelledby="sources">
				<h2 id="sources">
					{t("Sources and code", "Allikad ja lähtekood")}
				</h2>
				<ul>
					<li>
						<a href="https://www.cloudflare.com/learning/dns/what-is-dns/">
							{t(
								"Cloudflare · DNS resolution",
								"Cloudflare · Nime lahendamine DNS-is"
							)}
						</a>
					</li>
					<li>
						<a href="https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Transport_Layer_Security">
							{t(
								"MDN · TLS and server authentication",
								"MDN · TLS ja serveri autentimine"
							)}
						</a>
					</li>
					<li>
						<a href="https://www.rfc-editor.org/rfc/rfc9110.html#section-15.4.9">
							RFC 9110 §15.4.9 · 308 Permanent Redirect
						</a>
					</li>
					<li>
						<a href="https://vercel.com/docs/cdn">
							{t(
								"Vercel · How the CDN serves requests",
								"Vercel · Kuidas sisuedastusvõrk päringutele vastab"
							)}
						</a>
					</li>
					<li>
						<a href="https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/How_browsers_work">
							{t(
								"MDN · How browsers render a page",
								"MDN · Kuidas brauser lehte kuvab"
							)}
						</a>
					</li>
					<li>
						<a href="https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API">
							MDN · Intersection Observer
						</a>
					</li>
					<li>
						<a href="https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control">
							MDN · Cache-Control
						</a>
					</li>
					<li>
						<a href={source + "lib/collectionPreview.ts"}>
							{t(
								"nigol.ee · How the four covers are chosen",
								"nigol.ee · Kuidas valin neli kaanepilti"
							)}
						</a>
					</li>
				</ul>
			</section>
		</BlogArticle>
	);
}
