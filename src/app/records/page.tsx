import { RecordIndex, metadataFor } from "./RecordIndex";

export const metadata = metadataFor("en");

export default function Page() {
	return <RecordIndex locale="en" />;
}
