import { Colophon, getMetadata } from "./Colophon";

export const dynamic = "force-static";
export const metadata = getMetadata("en");

export default function Page() {
	return <Colophon locale="en" />;
}
