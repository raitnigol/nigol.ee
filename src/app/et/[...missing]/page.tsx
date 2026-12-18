import { notFound } from "next/navigation";
export { metadata } from "../not-found";
// Unknown /et URLs should render the Estonian 404, even on a direct visit.
export default function Missing() {
	notFound();
}
