import {
	NetworkPost,
	getMetadata
} from "../../../blog/what-happens-when-you-type-nigol-ee/NetworkPost";

export const metadata = getMetadata("et");

export default function Page() {
	return <NetworkPost locale="et" />;
}
