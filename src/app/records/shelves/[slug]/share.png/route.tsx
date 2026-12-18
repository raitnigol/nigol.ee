import { renderCard } from "./card";
export const dynamic = "force-dynamic";
export function GET(
	_request: Request,
	context: Parameters<typeof renderCard>[1]
) {
	return renderCard("en", context);
}
