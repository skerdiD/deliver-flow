import { queryClient } from "@/lib/query-client";
import { api, ApiError } from "./client";

type Result = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string>;
};
type Failure = {
  success: false;
  message: string;
  fieldErrors?: Record<string, string>;
};
export async function mutate<T extends Result>(
  path: string,
  method: string,
  body: unknown,
): Promise<T | Failure> {
  try {
    const result = await api<T>(path, { method, body });
    if (
      result.success ||
      ("didMutate" in result && result.didMutate === true)
    ) {
      // These changes affect dashboard aggregates, project previews and the bell
      // as well as the edited resource. Invalidate the private namespace together.
      await queryClient.invalidateQueries({ queryKey: ["private"] });
      window.dispatchEvent(new Event("deliverflow:data-changed"));
    }
    return result;
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    const fieldErrors = error.fields
      ? Object.fromEntries(
          Object.entries(error.fields).map(([key, messages]) => [
            key,
            messages[0] ?? "",
          ]),
        )
      : undefined;
    return { success: false, message: error.message, fieldErrors };
  }
}
