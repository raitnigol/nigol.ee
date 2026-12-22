import { CdGuidePost, getMetadata } from "./CdGuidePost";

export const metadata = getMetadata("en");

export default function Page() {
	return <CdGuidePost locale="en" />;
}
