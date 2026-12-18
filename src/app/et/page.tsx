import { Home, homeMetadata } from "../Home";

export const metadata = homeMetadata("et");

export default function Page() {
	return <Home locale="et" />;
}
