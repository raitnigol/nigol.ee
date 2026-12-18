import { december } from "../../../../data/yearbooks";
import { renderYearbookCard } from "../../../yearbook/card";

export const dynamic = "force-dynamic";
export function GET() {
	return renderYearbookCard(december, "et");
}
