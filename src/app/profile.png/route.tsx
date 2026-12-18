import { profileCard } from "../../lib/profileCard";
export const dynamic = "force-static";
export function GET() {
	return profileCard(false);
}
