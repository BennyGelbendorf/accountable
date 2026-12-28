import { useSave } from "../../api/queries";
import type { Activity } from "../../api/types";
import { useMessage } from "../../shared/messages";

/** Marks a follow-up done, or not done again. */
export function useMarkDone() {
  const { mutate, isPending } = useSave<Activity>();
  const showMessage = useMessage();
  const mark = ({ id }: Activity, done: boolean, onSaved?: () => void) =>
    mutate(
      { method: "PATCH", path: `/activities/${id}`, body: { done } },
      {
        onSuccess: () => {
          showMessage(done ? "Follow-up done" : "Follow-up not done");
          onSaved?.();
        },
        onError: (error) => showMessage(error.message, true),
      },
    );
  return { mark, isPending };
}
