import {
	RecordPage,
	metadataFor,
	type Props
} from "../../../records/[id]/RecordPage";

export const generateMetadata = (props: Props) => metadataFor(props, "et");

export default function Page(props: Props) {
	return <RecordPage {...props} locale="et" />;
}
