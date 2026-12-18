import { recordsSitemap } from "./recordsSitemap";
export const dynamic = "force-dynamic";
export default function sitemap() {
	return recordsSitemap("en");
}
