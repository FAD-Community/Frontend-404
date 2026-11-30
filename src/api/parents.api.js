import { getAccounts } from "./accounts.api";

export async function getParentAccounts({
  search = "",
  status = "",
  page = 1,
  pageSize = 8,
  signal,
} = {}) {
  const result = await getAccounts({
    search,
    role: "Parent",
    status,
    page,
    pageSize,
    signal,
  });

  const items = Array.isArray(result) ? result : result?.items || [];
  return {
    items,
    page: result?.page ?? page,
    pageSize: result?.pageSize ?? pageSize,
    total: result?.total ?? items.length,
    counts: result?.counts || {},
  };
}
