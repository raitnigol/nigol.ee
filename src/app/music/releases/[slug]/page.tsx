import { ReleasePage, releaseMetadata, type ReleaseProps } from "./ReleasePage";
export function generateMetadata(props: ReleaseProps) {
	return releaseMetadata(props, "en");
}
export default function Page(props: ReleaseProps) {
	return <ReleasePage {...props} locale="en" />;
}
