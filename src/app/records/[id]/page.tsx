import { RecordPage, metadataFor, type Props } from "./RecordPage";

export const generateMetadata = (props: Props) => metadataFor(props, "en");

export default function Page(props: Props) {
	return <RecordPage {...props} locale="en" />;
}
