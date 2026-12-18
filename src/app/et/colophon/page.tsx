import { Colophon, getMetadata } from "../../colophon/Colophon";

export const dynamic = "force-static";
export const metadata = getMetadata("et");

export default function Page() {
	return <Colophon locale="et" />;
}
