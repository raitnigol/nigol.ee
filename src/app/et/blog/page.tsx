import { BlogIndex, getMetadata } from "../../blog/BlogIndex";

export const metadata = getMetadata("et");

export default function Page() {
	return <BlogIndex locale="et" />;
}
