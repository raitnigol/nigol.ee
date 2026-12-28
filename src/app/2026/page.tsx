import { december } from "../../data/yearbooks";
import { Yearbook } from "../yearbook/Yearbook";
import { yearbookMeta } from "../yearbook/edition";

export const dynamic = "force-dynamic";
export function generateMetadata() {
	return yearbookMeta(december, "en");
}

export default function Page() {
	return <Yearbook book={december} locale="en" />;
}
