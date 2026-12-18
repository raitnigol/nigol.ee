import { KiviPage, pageMeta } from "./KiviPage";
export const metadata = pageMeta("en");
export default function Page() {
	return <KiviPage locale="en" />;
}
