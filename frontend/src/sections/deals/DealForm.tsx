import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useContacts, useOrganizations, useSave } from "../../api/queries";
import { ApiError } from "../../api/client";
import type { Deal, Stage } from "../../api/types";
import { RecordOptions, SelectField, TextField } from "../../shared/fields";
import { changedValues, FormDialog, Wide } from "../../shared/FormDialog";
import { moneyInput, parseMoney } from "../../shared/format";
import { useMessage } from "../../shared/messages";
import { Block, Loaded } from "../../shared/states";
import { changeStage, isOpen, stageInfo, STAGES } from "./stages";

/** Adds a deal at a stage, or changes the one given. */
export function DealForm({ deal: given, stage: startStage = "New", onClose }: { deal?: Deal; stage?: Stage; onClose: () => void }) {
  // As it was when the form opened: the page behind can load a newer one, which must not look like a change made here.
  const [deal] = useState(given);
  const organizations = useOrganizations();
  const contacts = useContacts();
  const start = deal ?? { stage: startStage, ...changeStage("New", startStage, { probability: stageInfo(startStage).probability, close_date: null, expected_close_date: null }) };
  const form = useForm({
    defaultValues: {
      name: deal?.name ?? "",
      contact_id: String(deal?.contact_id ?? ""),
      organization_id: String(deal?.organization_id ?? ""),
      stage: start.stage,
      probability: String(start.probability),
      value_cents: moneyInput(deal?.value_cents ?? null),
      close_date: start.close_date ?? "",
    },
  });
  const { errors, dirtyFields } = form.formState;
  const stage = form.watch("stage");
  // The stage shown until now, and the expected date to go back to if a closed deal is reopened
  const shown = useRef({ stage: start.stage, expected: start.expected_close_date });
  const save = useSave<Deal>();
  const showMessage = useMessage();

  function followStage(next: Stage, dateInput: HTMLInputElement) {
    const { stage: before, expected } = shown.current;
    // A date typed only in part counts as empty, and would replace the one the deal has.
    const typed = dateInput.validity.badInput ? form.formState.defaultValues?.close_date : form.getValues("close_date");
    const after = changeStage(before, next, {
      probability: Number(form.getValues("probability")),
      close_date: typed || null,
      expected_close_date: expected,
    });
    shown.current = { stage: next, expected: after.expected_close_date };
    // Back at the stage it had: as it was saved
    const probability = deal && next === deal.stage ? deal.probability : after.probability;
    const closeDate = deal && next === deal.stage && !isOpen(next) ? deal.close_date : after.close_date;
    form.setValue("probability", String(probability), { shouldDirty: true });
    form.setValue("close_date", closeDate ?? "", { shouldDirty: true });
    form.clearErrors(["probability", "close_date"]);
  }

  // The organization filled in from a contact. It follows the contact until the owner chooses one:
  // with the keyboard, every contact on the way to the right one is chosen for a moment.
  const filled = useRef("");

  function fillOrganization(contactId: string) {
    if (form.getValues("organization_id") !== filled.current) return;
    const contact = contacts.data?.find(({ id }) => id === Number(contactId));
    filled.current = String(contact?.organization_id ?? "");
    form.setValue("organization_id", filled.current, { shouldDirty: true });
  }

  return (
    <FormDialog
      title={deal ? "Edit deal" : "Add deal"}
      saveLabel={deal ? "Save changes" : "Add deal"}
      form={form}
      onClose={onClose}
      onSave={async (values) => {
        const stageChanged = values.stage !== deal?.stage;
        const closing = stageChanged && !(isOpen(values.stage) && (!deal || isOpen(deal.stage)));
        // With a new stage, the probability and date on screen are the ones the owner chose, even if they match the old ones.
        const body = changedValues(values, dirtyFields, [...(stageChanged ? (["stage", "probability"] as const) : []), ...(closing ? (["close_date"] as const) : [])]);
        // Left out, an organization set to None would be filled in from the contact. When there is nothing
        // to fill in, it isn't sent: another window may have chosen one since the form opened.
        const contact = contacts.data?.find(({ id }) => id === Number(values.contact_id));
        if (body.contact_id && contact?.organization_id && !values.organization_id) body.organization_id = null;
        for (const name of ["contact_id", "organization_id", "probability"] as const) if (body[name]) body[name] = Number(body[name]);
        if ("value_cents" in body) body.value_cents = parseMoney(values.value_cents);
        // An expected date changed before closing the deal is no longer on screen, but it is the one to go back to.
        const { expected } = shown.current;
        const expectedBefore = deal ? (isOpen(deal.stage) ? deal.close_date : deal.expected_close_date) : null;
        const all = !isOpen(values.stage) && expected !== expectedBefore ? { ...body, expected_close_date: expected } : body;
        const saved = await save.mutateAsync(deal ? { method: "PATCH", path: `/deals/${deal.id}`, body: all } : { method: "POST", path: "/deals", body: all }).catch((error) => {
          // The date is no longer on screen, so say which one it is and how to get back to it.
          if (error instanceof ApiError && error.fields.expected_close_date) {
            const { expected_close_date: _, ...others } = error.fields;
            throw new ApiError(error.status, "The expected close date you typed isn't valid. Choose an open stage again to correct it.", others);
          }
          throw error;
        });
        showMessage(`${saved.name} ${deal ? "saved" : "added"}`);
        onClose();
      }}
    >
      <Wide><TextField label="Name" required error={errors.name?.message} {...form.register("name", { validate: (value) => !!value.trim() || "Enter a name" })} /></Wide>
      <Loaded query={contacts} placeholder={<Block className="h-[66px]" />}>
        {(all) => (
          <SelectField label="Main contact" error={errors.contact_id?.message} {...form.register("contact_id", { onChange: (event) => fillOrganization(event.target.value) })}>
            <RecordOptions records={all} />
          </SelectField>
        )}
      </Loaded>
      <Loaded query={organizations} placeholder={<Block className="h-[66px]" />}>
        {(all) => <SelectField label="Organization" error={errors.organization_id?.message} {...form.register("organization_id", { onChange: () => { filled.current = ""; } })}><RecordOptions records={all} /></SelectField>}
      </Loaded>
      <SelectField label="Stage" error={errors.stage?.message} {...form.register("stage", { onChange: (event) => followStage(event.target.value, event.target.form.elements.namedItem("close_date")) })}>
        {STAGES.map(({ name }) => <option key={name}>{name}</option>)}
      </SelectField>
      <TextField
        label="Probability (%)"
        className="num"
        inputMode="numeric"
        readOnly={!isOpen(stage)}
        hint={isOpen(stage) ? undefined : `Always ${stageInfo(stage).probability}% for a ${stage.toLowerCase()} deal`}
        error={errors.probability?.message}
        {...form.register("probability", { validate: (value) => (/^\d{1,3}$/.test(value.trim()) && Number(value) <= 100) || "Enter a whole number from 0 to 100" })}
      />
      <TextField
        label="Value (US dollars)"
        className="num"
        inputMode="decimal"
        placeholder="48,000"
        error={errors.value_cents?.message}
        {...form.register("value_cents", { validate: (value) => parseMoney(value) !== undefined || "Enter an amount such as 48,000" })}
      />
      <TextField
        label={isOpen(stage) ? "Expected close date" : "Close date"}
        type="date"
        className="num"
        error={errors.close_date?.message}
        {...form.register("close_date", { validate: (value) => isOpen(form.getValues("stage")) || !!value || `A ${form.getValues("stage").toLowerCase()} deal needs a close date` })}
      />
    </FormDialog>
  );
}
