import {
	ShelfPage,
	metadataFor,
	type Props
} from "../../../../records/shelves/[slug]/ShelfPage";

export const generateMetadata = (props: Props) => metadataFor(props, "et");

export default function Page(props: Props) {
	return <ShelfPage {...props} locale="et" />;
}
