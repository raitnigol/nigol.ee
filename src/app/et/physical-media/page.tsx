import {
	CollectionPage,
	collectionMetadata,
	type CollectionProps
} from "../../physical-media/CollectionPage";

export const metadata = collectionMetadata("et");

export default function PhysicalMediaPage(props: CollectionProps) {
	return <CollectionPage {...props} locale="et" />;
}
