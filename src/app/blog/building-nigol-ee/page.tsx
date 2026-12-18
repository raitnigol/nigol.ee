import { BuildingPost, getMetadata } from "./BuildingPost";

export const metadata = getMetadata("en");

export default function Page() {
	return <BuildingPost locale="en" />;
}
