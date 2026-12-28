import { useForm } from "react-hook-form";
import { useSave } from "../../api/queries";
import type { Activity, LoggedType } from "../../api/types";
import { SelectField, TextArea, TextField } from "../../shared/fields";
import { changedValues, FormDialog, Wide } from "../../shared/FormDialog";
import { timeInput } from "../../shared/format";
import { useMessage } from "../../shared/messages";
import { TYPE_NAMES } from "./types";

type Props = { on: { contact_id: number } | { deal_id: number }; activity?: Activity; onClose: () => void };

/** Logs an activity on a contact or deal, or changes the one given. */
export function ActivityForm({ on, activity, onClose }: Props) {
  const form = useForm({
    defaultValues: {
      type: (activity?.type ?? "note") as LoggedType,
      description: activity?.description ?? "",
      occurred_at: timeInput(activity ? new Date(activity.occurred_at) : new Date()),
      follow_up_date: activity?.follow_up_date ?? "",
    },
  });
  const { errors, dirtyFields } = form.formState;
  const save = useSave<Activity>();
  const showMessage = useMessage();

  return (
    <FormDialog
      title={activity ? "Edit activity" : "Log activity"}
      saveLabel={activity ? "Save changes" : "Log activity"}
      form={form}
      onClose={onClose}
      onSave={async (values) => {
        // A time left as it was isn't sent, so a new activity gets the exact time it is saved.
        const body = changedValues(values, dirtyFields, activity ? [] : ["type"]);
        if (body.occurred_at) body.occurred_at = new Date(values.occurred_at).toISOString();
        await save.mutateAsync(
          activity
            ? { method: "PATCH", path: `/activities/${activity.id}`, body }
            : { method: "POST", path: "/activities", body: { ...body, ...on } },
        );
        showMessage(activity ? "Activity saved" : `${TYPE_NAMES[values.type]} logged`);
        onClose();
      }}
    >
      <SelectField label="Type" error={errors.type?.message} {...form.register("type")}>
        {(["note", "call", "email"] as const).map((type) => (
          <option key={type} value={type}>
            {TYPE_NAMES[type]}
          </option>
        ))}
      </SelectField>
      <TextField
        label="When it happened"
        type="datetime-local"
        className="num"
        error={errors.occurred_at?.message}
        {...form.register("occurred_at", { validate: (value) => !!value || "Enter a date and time" })}
      />
      <Wide>
        <TextArea
          label="Description"
          required
          error={errors.description?.message}
          {...form.register("description", {
            validate: (value) => !!value.trim() || "Say what happened, or what needs doing",
          })}
        />
      </Wide>
      <TextField
        label="Follow-up date"
        type="date"
        className="num"
        hint="Shows on the dashboard until it's done"
        error={errors.follow_up_date?.message}
        {...form.register("follow_up_date")}
      />
    </FormDialog>
  );
}
