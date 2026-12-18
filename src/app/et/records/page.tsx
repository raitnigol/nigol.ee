import { RecordIndex, metadataFor } from "../../records/RecordIndex";

export const metadata = metadataFor("et");

export default function Page() {
	return <RecordIndex locale="et" />;
}
