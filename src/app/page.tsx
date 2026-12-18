import { Home, homeMetadata } from "./Home";

export const metadata = homeMetadata("en");

export default function Page() {
	return <Home locale="en" />;
}
