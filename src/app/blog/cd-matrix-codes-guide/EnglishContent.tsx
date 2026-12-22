import { IntentLink } from "../../../components/IntentLink";
import { DiscDiagram } from "./DiscDiagram";
import { CdGuideContents } from "./CdGuideContents";

export function EnglishContent() {
	return (
		<>
			<p>
				Two CDs can have the same cover, barcode and track list and
				still be different editions. The useful clues are often the
				smallest ones: a line of text around the centre hole, a barely
				visible IFPI code, or a company name on the back cover.
				Understanding those clues starts with separating three
				questions: what music is on the disc, how this copy was made,
				and which release it belongs to.
			</p>
			<p>
				This guide covers ordinary audio CDs first, then the exceptions
				that matter when collecting, buying or copying them. It explains
				how to identify your copy and when the available evidence leaves
				more than one possibility.
			</p>

			<div className="cd-layout">
				<CdGuideContents locale="en" />
				<div className="cd-sections">
					<h2 id="quick-start">Identify a CD: the quick version</h2>
					<ol>
						<li>
							Search the barcode or catalog number to find
							possible releases.
						</li>
						<li>
							Check the track list, disc count, packaging and
							printed company names.
						</li>
						<li>Read the complete matrix around the inner ring.</li>
						<li>
							Look separately for the mastering SID and mould SID
							codes.
						</li>
						<li>
							Compare your observations with the release’s
							photographs and notes.
						</li>
						<li>
							Record anything unresolved instead of selecting the
							closest-looking entry.
						</li>
					</ol>
					<p>
						A barcode is a useful starting point. The identification
						becomes stronger when several independent details agree.
						If the barcode matches but the disc contains two extra
						songs, that contradiction matters more than a familiar
						cover. If everything agrees except one tiny
						manufacturing suffix, investigate whether it is an
						ordinary variant before assuming you have discovered
						another edition.
					</p>

					<h2 id="how-cds-work">How a CD stores and plays audio</h2>
					<h3>The music is a stream of numbers</h3>
					<p>
						A conventional audio CD, or CD-DA, carries two channels
						of uncompressed PCM audio at 44,100 samples per second
						per channel and 16 bits per sample. Each channel gets
						its own sequence of values. A mono recording can occupy
						both channels with the same signal. These are the
						familiar CD parameters also given in the{" "}
						<a href="https://datatracker.ietf.org/doc/rfc9639/">
							IETF’s FLAC specification
						</a>
						.
					</p>
					<p>
						The arithmetic is straightforward: 44,100 × 16 × 2 =
						1,411,200 bits per second of audio, or 1,411.2 kbps.
						That is about 10.6 MB per minute before file headers. It
						is the audio payload, not the total physical data rate
						on the disc: synchronization, control and
						error-correction information also have to fit.
					</p>
					<p>
						An audio CD is not a folder of WAV or MP3 files. Ripping
						software reads its audio and writes files in a format
						you choose. A data CD containing MP3s is a different
						arrangement and needs a player that supports those
						files. The familiar 74- or 80-minute capacity describes
						playing time; the “700 MB” on a blank CD usually
						describes data capacity. Do not use that number as a
						WAV-file size limit without considering the format.
					</p>
					<p>
						An audio sector carries 2,352 bytes of audio, whereas a
						typical Mode 1 data sector leaves 2,048 bytes for file
						data; the rest serves additional structure and error
						protection. That is why the same disc has different
						quoted audio and file capacities. The{" "}
						<a href="https://cdrdao.sourceforge.net/cdrdao.html">
							cdrdao manual
						</a>{" "}
						lists these sector formats.
					</p>

					<h3>What the laser reads</h3>
					<p>
						On a pressed CD, a microscopic spiral of pits and lands
						is moulded into plastic beneath a reflective coating.
						The player reads through the clear polycarbonate from
						the underside, following the spiral from the inner
						programme area towards the edge. The data layer sits
						close to the label side, which is why damage there can
						be serious. The
						<a href="https://www.clir.org/pubs/reports/pub121/sec3/">
							{" "}
							NIST/CLIR guide to disc structure
						</a>{" "}
						illustrates the layers.
					</p>
					<p>
						“Pits are ones and lands are zeros” skips an important
						step. Transitions between them form a channel-coded
						signal. Eight-to-Fourteen Modulation (EFM) constrains
						that signal so the optical system can follow it. The
						player decodes it and reconstructs the audio data. The
						shared CD physical coding is documented in
						<a href="https://ecma-international.org/wp-content/uploads/ECMA-130_2nd_edition_june_1996.pdf">
							{" "}
							ECMA-130
						</a>
						, a CD-ROM standard rather than the complete audio-CD
						specification.
					</p>
					<p>
						CIRC, the Cross-Interleaved Reed–Solomon Code, provides
						error correction; interleaving helps spread the effect
						of localized damage. Correctable errors can be repaired
						exactly. When damage exceeds that ability, a player may
						conceal errors, mute, repeat or skip. The original
						<a href="https://www.worldradiohistory.com/Archive-Company-Publications/Philips-Technical-Review/80s/Philips-Technical-Review-1982.pdf#page=170">
							{" "}
							Philips technical paper on error correction
						</a>{" "}
						explains the error-correction design. Concealment is an
						attempt to keep playback tolerable, not proof that the
						original samples were recovered. A disc playing without
						obvious clicks is therefore a useful observation, but a
						separate question from a verified extraction.
					</p>
					<p>
						For analogue playback, a digital-to-analogue converter
						(DAC) turns the recovered samples into an electrical
						signal for amplification and speakers or headphones. The
						disc stores the numbers; the playback system turns them
						back into sound.
					</p>

					<h3>Track numbers are not song titles</h3>
					<p>
						The table of contents, or TOC, describes the track
						layout. Additional information travels in subcode
						channels. Optional CD-Text can contain titles and artist
						names; many discs have none. A computer may instead
						fetch those names from an online database. The
						<a href="https://libcdio.github.io/libcdio.html">
							{" "}
							libcdio documentation
						</a>{" "}
						explains that distinction. Seeing the correct album name
						on screen does not establish the manufacturing edition,
						and a wrong title does not automatically mean the disc
						contains the wrong music.
					</p>

					<h2 id="making-a-cd">
						From finished audio to a manufactured disc
					</h2>
					<p>
						The word <em>mastering</em> has two jobs here. Audio
						mastering concerns the finished sound: level, tonal
						balance and other production decisions. Glass mastering
						is part of manufacturing the physical disc. Confusing
						them is the source of many claims about “different
						masters.”
					</p>
					<p>
						For replication, the supplied programme becomes a
						physical master, then metal manufacturing tools. A
						stamper transfers the pattern during injection moulding;
						coating, protection and printing complete the disc.
						<a href="https://www.sonydadc.com/productsandservices/manufacturing">
							{" "}
							Sony DADC describes these factory stages
						</a>
						. In duplication, audio is instead written to recordable
						media.
						<a href="https://www.discmakers.com/resources/cd-faq">
							{" "}
							Disc Makers distinguishes both processes from audio
							mastering
						</a>
						.
					</p>
					<p>
						A factory can make another glass master using the same
						supplied audio. Conversely, an album can receive
						different audio preparation while its cover barely
						changes. The useful habit is to say exactly what you
						have evidence for: another manufacturing version,
						different audio data, or a documented remaster. Those
						are different findings.
					</p>

					<h2 id="disc-map">Where the matrix and IFPI codes are</h2>
					<DiscDiagram locale="en" />
					<p>
						Start near the centre hole. The reflective inner band
						often contains the main matrix string: letters, numbers,
						logos or a barcode-like pattern. Another much smaller
						inscription may identify the mastering equipment. The
						clear plastic hub can carry a mould code that appears
						only when the light hits it from the right direction.
						Positions and appearance vary; the diagram is a reading
						aid, not a template every disc must follow.
					</p>
					<p>
						Discogs calls its shared field{" "}
						<strong>Matrix (Runout)</strong>. On vinyl, that means
						markings around the runout area. On a CD, look in the
						inner ring. The borrowed field name does not mean you
						should look for a vinyl groove. Its{" "}
						<a href="https://support.discogs.com/hc/en-us/articles/360005054893-Database-Guidelines-5-Barcodes-Identifiers">
							identifier guidelines
						</a>{" "}
						also separate matrix text from mastering and mould SID
						fields.
					</p>

					<h2 id="identifiers">
						Which identifier answers which question?
					</h2>
					<div
						className="cd-table"
						role="region"
						aria-label="CD identifiers and their limitations"
						tabIndex={0}
					>
						<table>
							<thead>
								<tr>
									<th scope="col">Identifier</th>
									<th scope="col">Useful for</th>
									<th scope="col">
										Insufficient by itself for
									</th>
								</tr>
							</thead>
							<tbody>
								<tr>
									<th scope="row">Catalog number</th>
									<td>
										Finding the label’s edition or product
										family
									</td>
									<td>Proving an exact manufacturing run</td>
								</tr>
								<tr>
									<th scope="row">Retail barcode</th>
									<td>Narrowing the product search</td>
									<td>
										Establishing factory, date or
										authenticity
									</td>
								</tr>
								<tr>
									<th scope="row">Matrix string</th>
									<td>Comparing manufacturing details</td>
									<td>
										Decoding every suffix without
										plant-specific evidence
									</td>
								</tr>
								<tr>
									<th scope="row">Mastering SID</th>
									<td>
										Tracing production-mastering equipment
									</td>
									<td>
										Identifying the audio engineer or unique
										audio master
									</td>
								</tr>
								<tr>
									<th scope="row">Mould SID</th>
									<td>
										Tracing the mould involved in
										manufacture
									</td>
									<td>
										Giving the copy an individual serial
										number
									</td>
								</tr>
								<tr>
									<th scope="row">ISRC</th>
									<td>Identifying a recording</td>
									<td>
										Identifying the physical album edition
									</td>
								</tr>
								<tr>
									<th scope="row">Software Disc ID</th>
									<td>
										Matching a track layout to database
										candidates
									</td>
									<td>
										Reading the matrix or authenticating the
										object
									</td>
								</tr>
							</tbody>
						</table>
					</div>
					<p>
						Keep the catalog number as printed, including meaningful
						prefixes and punctuation. It may appear on the spine,
						disc and booklet in different forms.{" "}
						<a href="https://support.discogs.com/hc/en-us/articles/360005006614-Database-Guidelines-4-Label-Catalog-Number">
							Discogs’ catalog-number rules
						</a>{" "}
						cover these cases. Also separate it from a label code
						such as an
						<code> LC</code> number, a price code or a distributor’s
						reference.
					</p>
					<p>
						An ISRC can be embedded in the disc’s Q subcode. It
						follows the recording, and even a remaster may retain
						it: see
						<a href="https://isrc.ifpi.org/faqs">
							{" "}
							IFPI’s ISRC FAQ
						</a>
						. A{" "}
						<a href="https://musicbrainz.org/doc/Disc_ID">
							MusicBrainz Disc ID
						</a>{" "}
						uses track offsets; one ID can correspond to several
						releases. Neither mechanism replaces looking at the
						physical disc.
					</p>

					<h2 id="sid-codes">
						Mastering SID and mould SID: useful, with limits
					</h2>
					<p>
						The SID scheme began in 1994. Normally, four or five
						characters follow
						<code> IFPI</code>. A mastering code starts with{" "}
						<code>L</code>, which counts as one of those characters;
						the mould code is a separate inscription. The original{" "}
						<a href="https://www.illustrated-db-discography.nl/forum/lists/pics/0318/sid-code-implementation-guide.pdf#page=7">
							IFPI/Philips implementation guide
						</a>{" "}
						assigns these to manufacturing equipment, not albums.
						Introduction was gradual, so absence does not prove a
						pre-1994 copy. The guide also covers recordable media:
						an IFPI inscription is not an absolute pressed-CD test.
					</p>
					<p>
						Think about what an equipment identifier can actually
						tell you. The same machine can work on different albums.
						One album can be manufactured on several machines. A
						plant can change owners. A code is therefore one part of
						a historical identification, not a complete company
						biography. Discogs consequently warns against assigning
						manufacturers from SID codes alone.
					</p>
					<p>
						Glass mastering and moulding can involve different
						companies. A<em> Glass Mastered At</em> credit and a{" "}
						<em>Pressed By</em> credit therefore answer different
						questions. A generic <em>Manufactured By</em> credit can
						refer to the company overseeing production. Check the
						<a href="https://support.discogs.com/hc/en-us/articles/360005006614-Database-Guidelines-4-Label-Catalog-Number">
							{" "}
							company-credit rules
						</a>{" "}
						before turning a name in the matrix into a factory
						attribution.
					</p>
					<p>
						Use the complete matrix, visible company branding and
						documented history together. If a plant-specific guide
						explains a suffix, check that its rule covers the
						relevant period and format. Do not apply a decoding
						method learned from one factory to every CD with a
						similar-looking number. There is no reason to interpret
						an unexplained <code>01</code> as “the first edition”
						merely because it looks like a sequence.
					</p>

					<h2 id="reading-the-matrix">
						Reading and recording tiny inscriptions
					</h2>
					<p>
						Good light is more helpful than rubbing or polishing the
						hub. Hold the disc by its edge and centre, tilt it
						slowly, and try a plain dark background. A phone’s
						close-focus camera or a magnifying glass can help. Take
						several photographs at different angles: one image often
						catches the matrix while another reveals the mould
						inscription.
					</p>
					<ul>
						<li>
							Read around the whole ring. Tiny detached markings
							are easy to miss.
						</li>
						<li>
							Check both faces if text appears reversed or is
							obscured by printing.
						</li>
						<li>
							Distinguish similar characters carefully: 0/O, 1/I,
							5/S and 8/B.
						</li>
						<li>
							Keep letters, punctuation and logos; do not silently
							“correct” the inscription.
						</li>
						<li>
							Record each disc in a multi-disc set separately.
						</li>
						<li>
							Write down what remains unreadable and save the
							photograph for another look.
						</li>
					</ul>
					<p>
						In a personal record, distinguish <em>not inspected</em>
						, <em>unreadable</em> and <em>checked, not found</em>.
						An empty field cannot communicate all three. If you
						enter the information into Discogs, follow its
						transcription rules and put orientation or other
						explanations in notes. Keep the matrix and both SID
						codes from one copy together; never build a “complete”
						combination by borrowing missing pieces from somebody
						else’s disc.
					</p>
					<p>
						Transcribe before searching. Otherwise it is
						surprisingly easy to decide that an ambiguous character
						must be whatever the first search result says. Your
						photograph and initial reading are useful evidence
						precisely because they were made independently of the
						candidate entry.
					</p>

					<h2 id="finding-your-release">
						Finding the right release on Discogs
					</h2>
					<p>
						A{" "}
						<a href="https://support.discogs.com/hc/en-us/articles/360005055493-Database-Guidelines-16-Master-Release">
							Discogs master release
						</a>{" "}
						groups related editions. It is not the physical pressing
						you own and does not promise common audio mastering.
						Work down to an individual release, then examine its
						identifiers, images and notes.
					</p>
					<h3>
						Build a shortlist, then try to disprove each candidate
					</h3>
					<p>
						Search the barcode first if it is available. If that
						produces too many results, combine the artist with the
						catalog number or a distinctive matrix fragment. Search
						with and without spaces when necessary, while preserving
						the original transcription in your notes. A failed
						search can mean the database lacks that detail, rather
						than that your disc is unusual or fake.
					</p>
					<p>
						Compare the candidates in a consistent order: format and
						disc count; tracks and bonus material; packaging;
						disc-face printing; company and catalog text; finally
						the complete manufacturing inscriptions. This avoids
						spending ten minutes on a tiny suffix before noticing
						that one candidate is a two-disc edition.
					</p>
					<p>
						Use photographs to inspect the details that the text
						does not explain. Does the company credit actually
						match? Is the supposed extra logo printed on the disc or
						attached to the case? Read the submission history when
						the main page contains contradictions. A populated field
						is not automatically more trustworthy than a clear
						photograph of the object.
					</p>
					<h3>
						Missing information and conflicting information are
						different
					</h3>
					<p>
						“No mould SID entered” means nobody has supplied one
						there. “No mould SID found on this copy after
						inspection” is a different observation. It does not
						establish that every copy of the edition lacks one.
						Likewise, an unlisted suffix may be an unrecorded
						variant. A different track list is an actual conflict.
						Keep these distinctions in your notes; they prevent
						incomplete cataloguing from becoming false certainty.
					</p>
					<p>
						For a purchase where the edition matters, ask the seller
						for the disc face, rear artwork and readable hub
						photographs. A listing under a particular release tells
						you which entry the seller selected. You still need
						evidence that the copy being sold matches it.
					</p>

					<h2 id="worked-example">
						A worked example: three plausible candidates
					</h2>
					<p>
						<strong>This example is fictional.</strong> The album,
						label and code combinations are invented for the
						exercise and do not identify real factories. Suppose
						your copy of <em>Night Bus</em> on Example Records has
						catalog number <code>EXM-042</code>, ten tracks, a blue
						disc face and 1991 ℗/© text. You read:
					</p>
					<ul>
						<li>
							Matrix: <code>EXM-042 02</code>
						</li>
						<li>
							Mastering SID: <code>IFPI LZ99</code>
						</li>
						<li>
							Mould SID: <code>IFPI Z901</code>
						</li>
					</ul>
					<p>
						A search finds three entries with the same printed
						barcode and catalog number. Rather than picking the
						oldest date, compare the evidence.
					</p>
					<div
						className="cd-table"
						role="region"
						aria-label="Fictional CD identification example"
						tabIndex={0}
					>
						<table>
							<thead>
								<tr>
									<th scope="col">Candidate</th>
									<th scope="col">What the entry shows</th>
									<th scope="col">Assessment</th>
								</tr>
							</thead>
							<tbody>
								<tr>
									<th scope="row">A</th>
									<td>
										Ten tracks; blue disc; matrix{" "}
										<code>EXM-042 01</code>; no SID data
										entered
									</td>
									<td>
										Similar, but the matrix differs and the
										SID evidence is incomplete
									</td>
								</tr>
								<tr>
									<th scope="row">B</th>
									<td>
										Ten tracks; blue disc; matrix{" "}
										<code>EXM-042 02</code>; mastering{" "}
										<code>LZ99</code>; mould{" "}
										<code>Z902</code>
									</td>
									<td>
										Strongest candidate; investigate the
										different mould suffix
									</td>
								</tr>
								<tr>
									<th scope="row">C</th>
									<td>
										Twelve tracks; red disc; matching matrix
										and SID strings
									</td>
									<td>
										Conflicting physical and programme
										details; do not select it just for the
										codes
									</td>
								</tr>
							</tbody>
						</table>
					</div>
					<p>
						Candidate B deserves the closest look. If its artwork,
						company credits and other details agree, your mould code
						may be a previously unlisted variant. Record it as a
						possible match until that distinction is resolved. There
						is no need to invent a new release date from the final
						digits.
					</p>
					<p>
						Candidate A is not confirmed just because its page says
						1991. An empty SID field does not tell you what another
						collector inspected, and the matrix difference needs an
						explanation. Candidate C demonstrates the other danger:
						manufacturing strings cannot overrule contradictory
						contents. The entry may be wrong, the packaging may have
						been mixed, or another distinction may be missing. Each
						possibility needs evidence.
					</p>
					<p>
						Finally, the SID markings on your own disc rule out
						treating its 1991 copyright text as proof of manufacture
						in that year. They do not tell you exactly which later
						year it was made. A useful collection note would be:
						“Candidate B; all checked details agree except mould
						suffix. Exact manufacturing date unknown.” That is more
						informative than a confident but unsupported “1991 first
						press.”
					</p>

					<h2 id="dates-and-first-pressings">
						Copyright years, countries and “first press”
					</h2>
					<p>
						Separate the album’s original release, the issue date of
						this edition, and the manufacturing date of this copy.
						Old ℗ and © years can remain on later editions. The{" "}
						<a href="https://support.discogs.com/hc/en-us/articles/360005055093-Database-Guidelines-8-Release-Date">
							Discogs date guidelines
						</a>{" "}
						warn against substituting the original recording’s year
						for the actual release date. An unknown date can stay
						unknown.
					</p>
					<p>
						“First pressing” also needs a scope. First anywhere?
						First in Japan? First CD issue of an album originally
						released on vinyl? First batch of a particular reissue?
						A seller and buyer can agree on the words while meaning
						different things. Before paying extra, ask which claim
						is being made and what distinguishes that edition
						physically.
					</p>
					<p>
						On Discogs,{" "}
						<a href="https://support.discogs.com/hc/en-us/articles/360005006754-Database-Guidelines-7-Country">
							country means the release market
						</a>
						, not automatically the place of manufacture. A
						German-made disc can belong to an edition sold
						elsewhere. Nor do barcode prefixes settle the question:{" "}
						<a href="https://support.gs1.org/support/solutions/articles/43000734188">
							GS1 explicitly says they do not establish country of
							origin
						</a>
						.
					</p>
					<p>
						A printed factory name or corporate address can help
						establish a date range if its history is documented.
						Phrase that result as a range or a bound: “not earlier
						than…” is different from “released in…”. Similar
						printing, an old jewel case or a missing barcode can
						suggest questions to investigate, but none creates a
						manufacturing date on its own.
					</p>
					<p>
						A date encoded in the matrix may refer to the production
						master, rather than when this individual disc was
						pressed. Existing masters and metal parts can serve
						later production. Factory documentation from{" "}
						<a href="https://www.keyproduction.co.uk/knowledge/supplying-masters-and-artwork/">
							Key Production
						</a>{" "}
						and{" "}
						<a href="https://www.discmakers.com/terms/">
							Disc Makers
						</a>{" "}
						describes retaining production materials. Even a
						correctly decoded date therefore need not be your copy’s
						manufacturing date.
					</p>

					<h2 id="variants-and-releases">
						A manufacturing variant or another release?
					</h2>
					<p>
						Discogs’{" "}
						<a href="https://support.discogs.com/hc/en-us/articles/360005006334-Database-Guidelines-1-General-Rules">
							general rules
						</a>{" "}
						allow distinguishable editions but exclude ordinary
						manufacturing variations from being separate releases.
						Different artwork, content or manufacturers can matter;
						another stamper suffix does not automatically create an
						edition. To submit a new release, you must have that
						exact edition in your possession. Explain the
						distinguishing evidence so another collector can repeat
						the identification.
					</p>
					<p>
						Variant numbers in an entry are database labels, not a
						chronology of production. Treat “variant 1” as a way to
						refer to one recorded set of markings. It is not a
						certificate that this combination left the factory
						first, or that it sounds better than variant 12.
					</p>
					<p>
						For an unlisted minor variant of an otherwise matching
						release, add its complete matrix and SID set without
						overwriting another copy’s codes. Follow the existing
						descriptions and variant numbering, and explain what you
						checked in the submission notes. If the difference may
						indicate another manufacturer or production job, check
						the company profile and ask in the Database Forum. These
						steps follow the{" "}
						<a href="https://support.discogs.com/hc/en-us/articles/360005054893-Database-Guidelines-5-Barcodes-Identifiers">
							Discogs identifier guidelines
						</a>
						.
					</p>
					<p>
						Also distinguish <em>reissue</em>, <em>repress</em> and{" "}
						<em>remaster</em>. In{" "}
						<a href="https://support.discogs.com/hc/en-us/articles/360005006654-Database-Guidelines-6-Format">
							Discogs terminology
						</a>
						, a repress requires support for production from the
						original master disc. A reissue can be a later
						presentation of the work; neither label alone
						establishes changed audio. An added shop or promotional
						sticker likewise does not automatically create a
						separate edition.
					</p>

					<h2 id="pressed-or-cdr">Pressed CD, CD-R or CD-RW?</h2>
					<p>
						A pressed CD carries a moulded pattern. A CD-R uses a
						recording dye; a CD-RW uses a material whose optical
						state can be changed and rewritten. These are
						differences in the carrier. Either pressed or recordable
						media can carry an audio-CD programme. Professional disc
						printing does not settle which process was used.
					</p>
					<p>
						The audio format does not guarantee player
						compatibility. CD-RW needs a player that supports it;
						compatibility with recorded CD-Rs should also be checked
						in the player’s manual.
						<a href="https://www.sony.com/electronics/support/articles/00009285">
							{" "}
							Sony’s guidance
						</a>{" "}
						also notes that an unfinalized recording may not be
						recognized.
					</p>
					<p>
						Examine the hub, the recording surface and the
						manufacturer’s description together. A coloured
						underside, a visible recorded boundary or a media type
						code can be useful clues. Do not turn colour into a
						verdict: look for a consistent explanation of the object
						in front of you.
					</p>
					<p>
						A compatible drive can provide additional media
						information, including ATIP: Absolute Time in Pregroove,
						associated with recordable CD media. The{" "}
						<a href="https://qpxtool.sourceforge.io/glossar.html#atip">
							QPxTool glossary explains ATIP
						</a>
						. An unsupported or failed query is inconclusive.
						Blank-media information also does not tell you who
						recorded this album onto it, when they did so or whether
						they had permission.
					</p>
					<p>
						For a small independent release, an officially sold CD-R
						can be exactly the intended edition. If you prefer
						pressed discs, ask that specific question before buying.
						“Official,” “factory printed” and “pressed” are three
						different claims, and a seller answering one has not
						necessarily answered the others.
					</p>

					<h2 id="pressing-and-sound">
						Does another pressing mean different sound?
					</h2>
					<p>
						Manufacturing identification and audio comparison
						require different evidence. A matrix difference can
						justify investigating the audio; it cannot describe an
						equalizer setting or prove a different tape source.
						Likewise, “remastered” on a sticker tells you a claim
						was made, not whether you will prefer the result.
					</p>
					<p>
						If two correctly extracted and aligned recordings
						contain identical PCM samples and require the same
						playback processing, they deliver the same digital audio
						to the same playback chain. That does not make their
						packaging, provenance or collectible identity identical.
						It simply answers the audio-data question.
					</p>
					<h3>What a secure rip and database match establish</h3>
					<p>
						A secure ripper attempts to detect and resolve reading
						problems.
						<a href="https://www.exactaudiocopy.de/features-of-eac/">
							{" "}
							Exact Audio Copy
						</a>
						, for example, reports uncertain positions and supports
						extraction logs and cue sheets. Keep the log,
						drive/settings information and any error reports with
						the files. “The rip finished” is a weaker result than a
						documented, verified extraction.
					</p>
					<p>
						<a href="https://www.accuraterip.com/">AccurateRip</a>{" "}
						compares extracted audio with other submissions. A
						matching result gives valuable evidence that the covered
						audio was read consistently. No match can mean an
						unrepresented disc or pressing as well as a problem, so
						read the actual result rather than translating every
						unfamiliar status into “bad CD.”
					</p>
					<p>
						<a href="https://cue.tools/wiki/CTDB">
							CUETools Database, or CTDB
						</a>
						, can also verify rips and repair some errors. Its
						documented checks do not cover hidden track-one audio or
						every sample at the disc boundaries. Neither database
						examines your booklet, mould code or seller’s
						provenance. A match is evidence about the checked audio,
						not an authenticity certificate for the physical
						edition.
					</p>
					<p>
						For storage,{" "}
						<a href="https://www.xiph.org/flac/features.html">
							FLAC is lossless
						</a>
						: decoding reconstructs the encoded audio exactly.
						Preserve the original extraction before applying volume
						changes, de-emphasis or other processing. A cue sheet
						and scans keep information that a folder of track files
						may not explain, such as gaps, index positions and
						artwork.
					</p>
					<p>
						For comparing editions, use a like-for-like extraction
						and account for drive offsets, track boundaries and
						playback flags. Identical peak percentages do not prove
						identical samples: many different recordings can reach
						the same maximum value. A loudness or dynamic-range
						number also cannot substitute for documented sources and
						a careful listening comparison. Keep the claim narrower
						than the measurement.
					</p>

					<h2 id="special-cases">Exceptions worth checking</h2>
					<h3>Pre-emphasis</h3>
					<p>
						Some CDs contain audio prepared with pre-emphasis and
						need the corresponding de-emphasis during playback.
						Missing that step can make a rip sound overly bright.
						Pre-emphasis information can be read from the TOC or the
						track subcode, and software does not always check both,
						as a{" "}
						<a href="https://forum.dbpoweramp.com/forum/dbpoweramp/cd-ripper/329709-does-the-ripper-show-pre-emphasis">
							dBpoweramp developer explains
						</a>
						. Check what your ripper detects and whether your player
						applies de-emphasis. A missing flag in one program is
						not conclusive, and listening alone cannot establish it.
						The preservation project{" "}
						<a href="https://amiaopensource.github.io/ffmprovisr/">
							ffmprovisr
						</a>{" "}
						documents CD de-emphasis. Keep an untouched extraction
						and label any processed listening copy.
					</p>
					<h3>Hidden audio, gaps and additional sessions</h3>
					<p>
						Hidden Track One Audio, or HTOA, sits before the usual
						start of track one. Whether you can extract it depends
						on the disc, drive and software. Long silence followed
						by music inside the final track is a different kind of
						hidden content. If preservation is the goal, inspect
						gaps and additional sessions rather than assuming that
						every meaningful byte became an ordinary numbered audio
						file.
					</p>
					<p>
						An enhanced CD or CD Extra can combine audio with a
						separate data session containing videos or other
						computer content. A normal audio rip does not preserve
						that material; check it separately. Sony’s
						<a href="https://www.sonymusic.co.jp/page/support_spec">
							{" "}
							format guide
						</a>{" "}
						describes CD Extra alongside its other formats.
					</p>
					<h3>HDCD, SACD and premium-material CDs</h3>
					<ul>
						<li>
							<strong>HDCD</strong> embeds control information in
							a 16-bit PCM stream. Compatible decoding can apply
							features such as Peak Extend; a logo is not proof
							that every feature is used.{" "}
							<a href="https://www.ffmpeg.org/ffmpeg-filters.html#hdcd">
								FFmpeg documents its decoder
							</a>
							.
						</li>
						<li>
							<strong>SACD</strong> requires compatible playback
							for its high-density layer. A hybrid SACD also has a
							conventional CD layer; an ordinary CD drive reading
							that layer has not extracted the SACD programme.{" "}
							<a href="https://www.sonymusic.co.jp/page/support_spec">
								Sony explains the distinction
							</a>
							.
						</li>
						<li>
							<strong>SHM-CD</strong> concerns disc material.{" "}
							<a href="https://www.universal-music.co.jp/international/kamijake/cat/shmcd/">
								Universal describes its different polycarbonate
								formulation
							</a>
							. It does not turn the CD programme into a higher
							sample-rate format.
						</li>
						<li>
							<strong>UHQCD</strong> is a manufacturing product
							described by{" "}
							<a href="https://www.memory-tech.co.jp/guidance/cd/uhqcd/">
								Memory-Tech
							</a>
							. Check the actual release and mastering credits
							rather than inferring them from the acronym.
						</li>
						<li>
							<strong>Blu-spec CD and CD2</strong> are CD
							manufacturing brands, not Blu-ray audio discs.
							Sony’s specification notes confirm CD2 playback on
							ordinary CD players.
						</li>
					</ul>
					<p>
						Keep the full format name. SHM-CD and SHM-SACD are not
						interchangeable, and “hybrid” carries information about
						playable layers. These distinctions matter more at
						checkout than a general promise of “audiophile quality.”
						An attractive manufacturing process does not remove the
						need to identify the underlying audio edition.
					</p>

					<h2 id="condition-and-authenticity">
						Condition, authenticity and keeping the evidence
					</h2>
					<p>
						Treat authenticity as a comparison of evidence. Look for
						agreement between the label’s documented release,
						packaging, disc printing, manufacturing inscriptions and
						provenance. Poor print, unexpected media or
						contradictory company text are reasons to investigate.
						None should become a universal test: legitimate
						independent releases can be simple, and an imitation can
						look polished.
					</p>
					<p>
						Check that the disc and paperwork belong together. A
						used jewel case can have been replaced; a booklet or
						disc can have been swapped. Describe a mixed copy as
						mixed rather than forcing every component into one
						release entry. Keep obi strips, inserts and relevant
						stickers with the record of the copy, and distinguish
						missing original material from something the edition
						never included.
					</p>
					<p>
						Inspect both sides under good light. Scratches, pinholes
						or colour changes deserve attention, but an appearance
						alone does not quantify readability. Separate “looks
						clean,” “played through” and “verified rip.” For a
						problematic disc, preserve the observations and
						extraction log instead of claiming that a successful
						first track proves the whole album is healthy.
					</p>
					<p>
						The{" "}
						<a href="https://www.archives.gov/preservation/holdings-maintenance/machine-readable">
							US National Archives
						</a>{" "}
						recommends handling discs by the edge and centre,
						avoiding flexing, and cleaning gently from the centre
						outwards with a soft lint-free cloth. Use an appropriate
						case and avoid heat, direct sunlight and abrupt changes
						in storage conditions; the{" "}
						<a href="https://www.clir.org/pubs/reports/pub121/sec5/">
							NIST/CLIR guide
						</a>{" "}
						discusses these environmental effects. Maintain verified
						copies of important audio: good storage helps, but it
						does not make an optical disc a permanent backup.
					</p>

					<h2 id="collection-checklist">
						A record you can actually use later
					</h2>
					<p>
						A useful collection record lets somebody else understand
						the conclusion without repeating every search. Save the
						observation as well as the database link, because
						entries can change and a link alone does not show which
						features you checked.
					</p>
					<ul>
						<li>
							<strong>Release:</strong> artist, title, label,
							catalog numbers, barcode and candidate release URL.
						</li>
						<li>
							<strong>Physical copy:</strong> format, packaging,
							disc count, included inserts and missing or replaced
							parts.
						</li>
						<li>
							<strong>Each disc:</strong> complete matrix,
							mastering SID, mould SID, other markings and clear
							photographs.
						</li>
						<li>
							<strong>Programme:</strong> track list, bonus
							material and relevant flags or additional sessions.
						</li>
						<li>
							<strong>Verification:</strong> what matched, what
							differed, what was unreadable and what you have not
							checked.
						</li>
						<li>
							<strong>Preservation:</strong> condition
							observations, extraction date, log and verification
							results when available.
						</li>
					</ul>
					<p>
						Use a plain confidence statement:{" "}
						<strong>exact documented match</strong>,
						<strong> likely release, variant unresolved</strong>, or
						<strong> identification still open</strong>. A small
						unknown does not make the work useless. It shows the
						next person exactly what remains to be checked, and
						keeps a promising lead from turning into an invented
						fact.
					</p>
					<p>
						For examples of the editions I collect, you can browse
						my{" "}
						<IntentLink href="/physical-media">
							record shelf
						</IntentLink>
						.
					</p>

					<section className="post-sources" aria-labelledby="sources">
						<h2 id="sources">Sources and further reading</h2>
						<p>
							Links beside the relevant passages lead to the
							underlying documentation. For a specific disputed
							release, check the current database rules and the
							evidence for that edition as well.
						</p>
						<ul>
							<li>
								<a href="https://support.discogs.com/hc/en-us/articles/360005054893-Database-Guidelines-5-Barcodes-Identifiers">
									Discogs: Barcodes &amp; Identifiers
								</a>
							</li>
							<li>
								<a href="https://support.discogs.com/hc/en-us/articles/360004051833-How-To-Find-Information-On-A-CD">
									Discogs: How to Find Information on a CD
								</a>
							</li>
							<li>
								<a href="https://www.illustrated-db-discography.nl/forum/lists/pics/0318/sid-code-implementation-guide.pdf#page=7">
									IFPI / Philips: SID Code Implementation
									Guide, mirrored original document
								</a>
							</li>
							<li>
								<a href="https://www.clir.org/pubs/reports/pub121/sec3/">
									NIST / CLIR: Care and Handling of CDs and
									DVDs — Disc Structure
								</a>
							</li>
							<li>
								<a href="https://libcdio.github.io/libcdio.html">
									GNU libcdio: CD formats, metadata and disc
									access
								</a>
							</li>
							<li>
								<a href="https://cue.tools/wiki/CTDB">
									CUETools Database: verification and its
									limits
								</a>
							</li>
							<li>
								<a href="https://www.archives.gov/preservation/holdings-maintenance/machine-readable">
									US National Archives: care of optical discs
								</a>
							</li>
						</ul>
					</section>
				</div>
			</div>
		</>
	);
}
