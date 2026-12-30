import { useForm } from "react-hook-form";
import { ApiError } from "../../api/client";
import { useOrganizations, useSave } from "../../api/queries";
import type { Contact } from "../../api/types";
import { RecordOptions, SelectField, TextField } from "../../shared/fields";
import { changedValues, FormDialog, Wide } from "../../shared/FormDialog";
import { useMessage } from "../../shared/messages";
import { Block, Loaded } from "../../shared/states";
import { PictureField, pictureToSend } from "./PictureField";
import { STATUSES } from "./StatusLabel";

/** What the fields show when the form opens. */
const startValues = (contact: Contact | undefined) => ({
  name: contact?.name ?? "",
  job_title: contact?.job_title ?? "",
  organization_id: String(contact?.organization_id ?? ""),
  status: contact?.status ?? "Lead",
  email: contact?.email ?? "",
  phone: contact?.phone ?? "",
  avatar: contact?.avatar_version ?? null, // see PictureField
});
export type ContactValues = ReturnType<typeof startValues>;

/** Adds a contact, or changes the one given. */
export function ContactForm({ contact, onClose }: { contact?: Contact; onClose: () => void }) {
  const organizations = useOrganizations();
  const form = useForm({ defaultValues: startValues(contact) });
  const { errors, dirtyFields } = form.formState;
  const save = useSave<Contact>();
  const showMessage = useMessage();

  return (
    <FormDialog
      title={contact ? "Edit contact" : "Add contact"}
      saveLabel={contact ? "Save changes" : "Add contact"}
      form={form}
      onClose={onClose}
      onSave={async (values) => {
        const body = changedValues(values, dirtyFields);
        if (body.organization_id) body.organization_id = Number(body.organization_id);
        if (typeof body.avatar === "string") body.avatar = pictureToSend(body.avatar);
        const saved = await save
          .mutateAsync(
            contact
              ? { method: "PATCH", path: `/contacts/${contact.id}`, body }
              : { method: "POST", path: "/contacts", body },
          )
          .catch((error) => {
            // Back to the picture the contact has, so that everything else can still be saved
            if (error instanceof ApiError && "avatar" in error.fields) form.resetField("avatar");
            throw error;
          });
        showMessage(`${saved.name} ${contact ? "saved" : "added"}`);
        onClose();
      }}
    >
      <Wide>
        <TextField
          label="Name"
          required
          error={errors.name?.message}
          {...form.register("name", { validate: (value) => !!value.trim() || "Enter a name" })}
        />
      </Wide>
      <Wide>
        <PictureField contact={contact} form={form} />
      </Wide>
      <TextField label="Job title" error={errors.job_title?.message} {...form.register("job_title")} />
      <SelectField label="Status" error={errors.status?.message} {...form.register("status")}>
        {STATUSES.map((status) => (
          <option key={status}>{status}</option>
        ))}
      </SelectField>
      <Wide>
        <Loaded query={organizations} placeholder={<Block className="h-[66px]" />}>
          {(all) => (
            <SelectField
              label="Organization"
              error={errors.organization_id?.message}
              {...form.register("organization_id")}
            >
              <RecordOptions records={all} />
            </SelectField>
          )}
        </Loaded>
      </Wide>
      <TextField label="Email" type="email" error={errors.email?.message} {...form.register("email")} />
      <TextField label="Phone" type="tel" error={errors.phone?.message} {...form.register("phone")} />
    </FormDialog>
  );
}
