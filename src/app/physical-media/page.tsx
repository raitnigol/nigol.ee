import {
	CollectionPage,
	collectionMetadata,
	type CollectionProps
} from "./CollectionPage";

export const metadata = collectionMetadata("en");

export default function PhysicalMediaPage(props: CollectionProps) {
	return <CollectionPage {...props} locale="en" />;
}
