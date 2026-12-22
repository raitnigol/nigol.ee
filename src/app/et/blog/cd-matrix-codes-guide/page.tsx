import {
	CdGuidePost,
	getMetadata
} from "../../../blog/cd-matrix-codes-guide/CdGuidePost";

export const metadata = getMetadata("et");

export default function Page() {
	return <CdGuidePost locale="et" />;
}
