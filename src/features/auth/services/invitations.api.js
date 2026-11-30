import { apiRequest } from "../../../api/apiClient";

export function getInvitationApi(token, options = {}) {
  return apiRequest(`/invitations/${encodeURIComponent(token)}`, options);
}

export function acceptInvitationApi(token, password, options = {}) {
  return apiRequest(`/invitations/${encodeURIComponent(token)}/accept`, {
    ...options,
    method: "POST",
    body: JSON.stringify({ password }),
  });
}
