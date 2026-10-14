export const ERROR_MESSAGE = {
	validation_error: "The request is not valid. See details for each field.",
	not_found: "No resource exists at this path.",
	consent_not_found: "No consent has been recorded for this subject.",
	payload_too_large: "The request body is larger than this service accepts.",
	unsupported_media_type: "Send the request body as application/json.",
	not_ready: "The service cannot reach a dependency it needs. Try again shortly.",
	internal_error: "Something went wrong on our side. Quote the request id if you contact support.",
} as const;

export const FIELD_MESSAGE = {
	BODY_NOT_JSON: "The body is not valid JSON.",
	SUBJECT_ID_FORMAT: "Use subj_ followed by 8 to 32 lowercase letters or digits.",
} as const;
