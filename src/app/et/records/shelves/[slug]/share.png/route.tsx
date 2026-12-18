import { renderCard } from "../../../../../records/shelves/[slug]/share.png/card";
export const dynamic = "force-dynamic";
export function GET(
	_request: Request,
	context: Parameters<typeof renderCard>[1]
) {
	return renderCard("et", context);
}
