import { ArtistDirectory, metadataFor } from "./ArtistDirectory";

export const metadata = metadataFor("en");

export default function Page() {
	return <ArtistDirectory locale="en" />;
}
