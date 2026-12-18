import {
	BuildingPost,
	getMetadata
} from "../../../blog/building-nigol-ee/BuildingPost";

export const metadata = getMetadata("et");

export default function Page() {
	return <BuildingPost locale="et" />;
}
