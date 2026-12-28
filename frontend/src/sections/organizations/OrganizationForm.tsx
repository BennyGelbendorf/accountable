import { useForm } from "react-hook-form";
import { useSave } from "../../api/queries";
import type { Organization } from "../../api/types";
import { TextArea, TextField } from "../../shared/fields";
import { changedValues, FormDialog, Wide } from "../../shared/FormDialog";
import { useMessage } from "../../shared/messages";

/** Adds an organization, or changes the one given. */
export function OrganizationForm({ organization, onClose }: { organization?: Organization; onClose: () => void }) {
  const form = useForm({
    defaultValues: {
      name: organization?.name ?? "",
      industry: organization?.industry ?? "",
      website: organization?.website ?? "",
      notes: organization?.notes ?? "",
    },
  });
  const { errors, dirtyFields } = form.formState;
  const save = useSave<Organization>();
  const showMessage = useMessage();

  return (
    <FormDialog
      title={organization ? "Edit organization" : "Add organization"}
      saveLabel={organization ? "Save changes" : "Add organization"}
      form={form}
      onClose={onClose}
      onSave={async (values) => {
        const body = changedValues(values, dirtyFields);
        const saved = await save.mutateAsync(
          organization
            ? { method: "PATCH", path: `/organizations/${organization.id}`, body }
            : { method: "POST", path: "/organizations", body },
        );
        showMessage(`${saved.name} ${organization ? "saved" : "added"}`);
        onClose();
      }}
    >
      <Wide>
        <TextField
          label="Name"
          required
          error={errors.name?.message}
          {...form.register("name", { validate: needed })}
        />
      </Wide>
      <TextField label="Industry" error={errors.industry?.message} {...form.register("industry")} />
      <TextField
        label="Website"
        placeholder="example.com"
        error={errors.website?.message}
        {...form.register("website")}
      />
      <Wide>
        <TextArea label="Notes" error={errors.notes?.message} {...form.register("notes")} />
      </Wide>
    </FormDialog>
  );
}

const needed = (value: string) => !!value.trim() || "Enter a name";
