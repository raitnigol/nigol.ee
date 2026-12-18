import {
	ArtistPage,
	metadataFor,
	type Props
} from "../../../../records/artists/[artist]/ArtistPage";

export const generateMetadata = (props: Props) => metadataFor(props, "et");

export default function Page(props: Props) {
	return <ArtistPage {...props} locale="et" />;
}
