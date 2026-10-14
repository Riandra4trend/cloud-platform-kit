export const STATE_MESSAGE = {
	LOADING: "Loading the platform report",
	ERROR_TITLE: "The platform report could not be loaded",
	ERROR_MISSING:
		"No report was found next to this page. Run npm run synth, which synthesizes every environment and writes the report and diagrams for the scorecard.",
	ERROR_INVALID:
		"The report does not match the schema this scorecard expects. Run npm run synth again with the same version of the kit.",
	ERROR_UNREACHABLE:
		"The report could not be fetched. Check that the page is served over HTTP, for example with npm run preview:scorecard.",
	RETRY: "Try again",
	NO_MATCHES_TITLE: "Nothing matches these filters",
	NO_MATCHES_BODY: "Clear the search or choose another filter to see results.",
	CLEAR_FILTERS: "Clear filters",
} as const;
