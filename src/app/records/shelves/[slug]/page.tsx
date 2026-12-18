import { ShelfPage, metadataFor, type Props } from "./ShelfPage";

export const generateMetadata = (props: Props) => metadataFor(props, "en");

export default function Page(props: Props) {
	return <ShelfPage {...props} locale="en" />;
}
