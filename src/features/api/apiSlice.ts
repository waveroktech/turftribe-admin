import {
  BaseQueryFn,
  FetchArgs,
  FetchBaseQueryError,
  createApi,
  fetchBaseQuery,
} from "@reduxjs/toolkit/query/react";
import { BASE_URL } from "@/lib/constants";
import { deleteUserToken, getUserToken } from "@/lib/session";
import { logOut } from "../auth/authSlice";
import { toast } from "sonner";
import { isMerchDemoRequest, merchDemoQuery } from "../merch/demo";

const baseQuery = fetchBaseQuery({
  baseUrl: BASE_URL,
  async prepareHeaders(headers, { ...rest }) {
    const token = await getUserToken("access-token");

    //  Automatically set JSON headers for normal requests
    if (typeof rest?.arg === "object" && !(rest?.arg?.body instanceof FormData)) {
      headers.set("Content-Type", "application/json");
      headers.set("Accept", "application/json");
    }

    //  bearer token 
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    return headers;
  },
});

const baseQueryWithReauth: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  // Merchandise endpoints aren't live yet; in demo mode they're served locally.
  if (isMerchDemoRequest(args)) return merchDemoQuery(args);

  const result: any = await baseQuery(args, api, extraOptions);

  // Subscriptions endpoints follow the newer contract: any 401 means the
  // session is gone. Other endpoints still signal it by message.
  const url = typeof args === "string" ? args : args.url;
  const subscriptionsUnauthorized =
    result?.error?.status === 401 && url.startsWith("/subscriptions");

  if (
    subscriptionsUnauthorized ||
    (result?.error &&
      [
        "Please,login again",
        "Unauthorized, provide authorization token",
        "Oops, this user does not exist",
      ].includes(result?.error?.data?.message))
  ) {
    deleteUserToken("access-token");
    api.dispatch(logOut());
    toast.info("Your session has expired, please log in again.");
  }

  return result;
};

//  Base API slice with tag types for automatic cache invalidation
export const apiSlice = createApi({
  baseQuery: baseQueryWithReauth,
  tagTypes: ["admin", "merch", "kyc", "subscriptions"],
  endpoints: () => ({}),
});