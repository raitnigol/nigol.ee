import { NetworkPost, getMetadata } from "./NetworkPost";

export const metadata = getMetadata("en");

export default function Page() {
	return <NetworkPost locale="en" />;
}
