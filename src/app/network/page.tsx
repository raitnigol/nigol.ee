import { Network, getMetadata } from "./Network";

export const metadata = getMetadata("en");

export default function Page() {
	return <Network locale="en" />;
}
