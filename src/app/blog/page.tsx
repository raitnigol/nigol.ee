import { BlogIndex, getMetadata } from "./BlogIndex";

export const metadata = getMetadata("en");

export default function Page() {
	return <BlogIndex locale="en" />;
}
