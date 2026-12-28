import { useMutation } from "@tanstack/react-query";
import { useCallback } from "react";

// Retain the existing form/transition interfaces while Query tracks each request.
export function useActionMutation<TArgs extends unknown[], TResult>(
  action: (...args: TArgs) => Promise<TResult>,
) {
  const { mutateAsync } = useMutation({
    mutationFn: (args: TArgs) => action(...args),
  });
  return useCallback((...args: TArgs) => mutateAsync(args), [mutateAsync]);
}
