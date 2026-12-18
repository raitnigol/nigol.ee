import { ArtistPage, metadataFor, type Props } from "./ArtistPage";

export const generateMetadata = (props: Props) => metadataFor(props, "en");

export default function Page(props: Props) {
	return <ArtistPage {...props} locale="en" />;
}
