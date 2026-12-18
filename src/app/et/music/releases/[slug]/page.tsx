import {
	ReleasePage,
	releaseMetadata,
	type ReleaseProps
} from "../../../../music/releases/[slug]/ReleasePage";
export function generateMetadata(props: ReleaseProps) {
	return releaseMetadata(props, "et");
}
export default function Page(props: ReleaseProps) {
	return <ReleasePage {...props} locale="et" />;
}
