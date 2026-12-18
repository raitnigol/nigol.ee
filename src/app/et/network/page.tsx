import { Network, getMetadata } from "../../network/Network";

export const metadata = getMetadata("et");

export default function Page() {
	return <Network locale="et" />;
}
