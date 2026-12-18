import {
	ArtistDirectory,
	metadataFor
} from "../../../records/artists/ArtistDirectory";

export const metadata = metadataFor("et");

export default function Page() {
	return <ArtistDirectory locale="et" />;
}
