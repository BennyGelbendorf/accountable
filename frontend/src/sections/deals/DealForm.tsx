import { useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useContacts, useOrganizations, useSave } from "../../api/queries";
import { ApiError } from "../../api/client";
import type { Contact, Deal, Stage } from "../../api/types";
import { RecordOptions, SelectField, TextField } from "../../shared/fields";
import { changedValues, FormDialog, Wide } from "../../shared/FormDialog";
import { moneyInput, parseMoney } from "../../shared/format";
import { useMessage } from "../../shared/messages";
import { Block, Loaded } from "../../shared/states";
import { changeStage, isOpen, stageInfo, STAGES, type FollowsStage } from "./stages";

type Start = FollowsStage & { stage: Stage };
type Values = ReturnType<typeof startValues>;

/** Where a new deal at this stage starts. */
const startAt = (stage: Stage): Start => ({
  stage,
  ...changeStage("New", stage, {
    probability: stageInfo(stage).probability,
    close_date: null,
    expected_close_date: null,
  }),
});

/** What the fields show when the form opens. */
const startValues = (deal: Deal | undefined, start: Start) => ({
  name: deal?.name ?? "",
  contact_id: String(deal?.contact_id ?? ""),
  organization_id: String(deal?.organization_id ?? ""),
  stage: start.stage,
  probability: String(start.probability),
  value_cents: moneyInput(deal?.value_cents ?? null),
  close_date: start.close_date ?? "",
});

/** With a new stage, the probability and date on screen are the ones the owner chose, even if they match the old ones. */
function sentWithStage(stage: Stage, deal: Deal | undefined): (keyof Values)[] {
  if (stage === deal?.stage) return [];
  const staysOpen = isOpen(stage) && (!deal || isOpen(deal.stage));
  return staysOpen ? ["stage", "probability"] : ["stage", "probability", "close_date"];
}

/** The date a deal goes back to if it is reopened, as it was saved. */
function expectedDate(deal: Deal | undefined) {
  if (!deal) return null;
  return isOpen(deal.stage) ? deal.close_date : deal.expected_close_date;
}

type Edit = {
  values: Values;
  dirty: Partial<Record<keyof Values, unknown>>;
  deal: Deal | undefined;
  contact: Contact | undefined;
  /** The expected date to go back to, which is no longer on screen once the deal is closed. */
  expected: string | null;
};

function changesToSend({ values, dirty, deal, contact, expected }: Edit) {
  const body: Partial<Record<keyof Deal, unknown>> = changedValues(values, dirty, sentWithStage(values.stage, deal));
  // Left out, an organization set to None would be filled in from the contact. When there is nothing
  // to fill in, it isn't sent: another window may have chosen one since the form opened.
  if (body.contact_id && contact?.organization_id && !values.organization_id) body.organization_id = null;
  for (const name of ["contact_id", "organization_id", "probability"] as const)
    if (body[name]) body[name] = Number(body[name]);
  if ("value_cents" in body) body.value_cents = parseMoney(values.value_cents);
  if (!isOpen(values.stage) && expected !== expectedDate(deal)) body.expected_close_date = expected;
  return body;
}

/** When the expected date is refused it is no longer on screen, so say which one it is and how to get back to it. */
function explainExpectedDate(error: unknown): never {
  if (!(error instanceof ApiError) || !error.fields.expected_close_date) throw error;
  const others = Object.fromEntries(Object.entries(error.fields).filter(([name]) => name !== "expected_close_date"));
  throw new ApiError(
    error.status,
    "The expected close date you typed isn't valid. Choose an open stage again to correct it.",
    others,
  );
}

/** Adds a deal at a stage, or changes the one given. */
export function DealForm({
  deal: given,
  stage: startStage = "New",
  onClose,
}: {
  deal?: Deal;
  stage?: Stage;
  onClose: () => void;
}) {
  // As it was when the form opened: the page behind can load a newer one, which must not look like a change made here.
  const [deal] = useState(given);
  const [start] = useState<Start>(() => deal ?? startAt(startStage));
  const organizations = useOrganizations();
  const contacts = useContacts();
  const form = useForm({ defaultValues: startValues(deal, start) });
  const { errors, dirtyFields } = form.formState;
  const stage = useWatch({ control: form.control, name: "stage" });
  // The stage shown until now, and the expected date to go back to if a closed deal is reopened
  const shown = useRef({ stage: start.stage, expected: start.expected_close_date });
  const save = useSave<Deal>();
  const showMessage = useMessage();
  const words = deal ? { title: "Edit deal", save: "Save changes" } : { title: "Add deal", save: "Add deal" };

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
  const findContact = (id: string) => contacts.data?.find((contact) => contact.id === Number(id));

  function fillOrganization(contactId: string) {
    if (form.getValues("organization_id") !== filled.current) return;
    filled.current = String(findContact(contactId)?.organization_id ?? "");
    form.setValue("organization_id", filled.current, { shouldDirty: true });
  }

  // These fields change others too.
  const contactField = form.register("contact_id");
  const organizationField = form.register("organization_id");
  const stageField = form.register("stage");

  async function saveDeal(values: Values) {
    const contact = findContact(values.contact_id);
    const body = changesToSend({ values, dirty: dirtyFields, deal, contact, expected: shown.current.expected });
    const saved = await save
      .mutateAsync(
        deal ? { method: "PATCH", path: `/deals/${deal.id}`, body } : { method: "POST", path: "/deals", body },
      )
      .catch(explainExpectedDate);
    showMessage(`${saved.name} ${deal ? "saved" : "added"}`);
    onClose();
  }

  return (
    <FormDialog title={words.title} saveLabel={words.save} form={form} onClose={onClose} onSave={saveDeal}>
      <Wide>
        <TextField
          label="Name"
          required
          error={errors.name?.message}
          {...form.register("name", { validate: (value) => !!value.trim() || "Enter a name" })}
        />
      </Wide>
      <Loaded query={contacts} placeholder={<Block className="h-[66px]" />}>
        {(all) => (
          <SelectField
            label="Main contact"
            error={errors.contact_id?.message}
            {...contactField}
            onChange={(event) => {
              void contactField.onChange(event);
              fillOrganization(event.target.value);
            }}
          >
            <RecordOptions records={all} />
          </SelectField>
        )}
      </Loaded>
      <Loaded query={organizations} placeholder={<Block className="h-[66px]" />}>
        {(all) => (
          <SelectField
            label="Organization"
            error={errors.organization_id?.message}
            {...organizationField}
            onChange={(event) => {
              void organizationField.onChange(event);
              filled.current = "";
            }}
          >
            <RecordOptions records={all} />
          </SelectField>
        )}
      </Loaded>
      <SelectField
        label="Stage"
        error={errors.stage?.message}
        {...stageField}
        onChange={(event) => {
          void stageField.onChange(event);
          followStage(
            event.target.value as Stage,
            event.target.form!.elements.namedItem("close_date") as HTMLInputElement,
          );
        }}
      >
        {STAGES.map(({ name }) => (
          <option key={name}>{name}</option>
        ))}
      </SelectField>
      <TextField
        label="Probability (%)"
        className="num"
        inputMode="numeric"
        readOnly={!isOpen(stage)}
        hint={isOpen(stage) ? undefined : `Always ${stageInfo(stage).probability}% for a ${stage.toLowerCase()} deal`}
        error={errors.probability?.message}
        {...form.register("probability", {
          validate: (value) =>
            (/^\d{1,3}$/.test(value.trim()) && Number(value) <= 100) || "Enter a whole number from 0 to 100",
        })}
      />
      <TextField
        label="Value (US dollars)"
        className="num"
        inputMode="decimal"
        placeholder="48,000"
        error={errors.value_cents?.message}
        {...form.register("value_cents", {
          validate: (value) => parseMoney(value) !== undefined || "Enter an amount such as 48,000",
        })}
      />
      <TextField
        label={isOpen(stage) ? "Expected close date" : "Close date"}
        type="date"
        className="num"
        error={errors.close_date?.message}
        {...form.register("close_date", {
          validate: (value) =>
            isOpen(form.getValues("stage")) ||
            !!value ||
            `A ${form.getValues("stage").toLowerCase()} deal needs a close date`,
        })}
      />
    </FormDialog>
  );
}
