import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { expect, test } from "vitest";
import { addressOf, fakeBackend, makeContact, show } from "../../test-tools";
import type { Contact } from "../../api/types";
import { ContactForm } from "./ContactForm";

const PNG = "\x89PNG\r\n\x1a\n the rest";
const bytes = (text: string) => Uint8Array.from(text, (letter) => letter.charCodeAt(0));
const file = (content: string, name = "photo.png", type = "image/png") => new File([bytes(content)], name, { type });

const ann = makeContact({ id: 6, name: "Ann Lee" });
const withPicture = { ...ann, avatar_version: "v1" };

/** Opens the form, and gives what was sent and the file field that the button opens. */
function open(contact?: Contact, answer: unknown = ann) {
  const sent = fakeBackend({
    "GET /organizations": [],
    "GET /contacts/6/avatar": "the saved picture",
    "PATCH /contacts/6": answer,
    "POST /contacts": answer,
  });
  show(<ContactForm contact={contact} onClose={() => {}} />);
  // `applyAccept` is off, because a person can choose any file in spite of it
  return { sent, user: userEvent.setup({ applyAccept: false }) };
}

const field = () => within(screen.getByRole("group", { name: "Picture" }));
const buttons = () =>
  field()
    .getAllByRole("button")
    .map((button) => button.textContent);
const input = () => screen.getByLabelText<HTMLInputElement>("Picture file");
const picture = () => document.querySelector("img");
const initials = () => document.querySelector("[role=dialog] [aria-hidden]");
const save = () => screen.getByRole("button", { name: /^(Save changes|Add contact)$/ });

test("a contact without a picture has its initials and one button", () => {
  open(ann);
  expect(buttons()).toEqual(["Add picture"]);
  expect(initials()).toHaveTextContent("AL");
  expect(input()).toHaveAttribute("accept", "image/jpeg,image/png,image/webp");
});

test("a new contact's initials follow the name on a grey circle", async () => {
  const { user } = open();
  expect(screen.getByLabelText(/Name/)).toHaveFocus();
  expect(initials()).toHaveTextContent(/^$/);
  await user.type(screen.getByLabelText(/Name/), "bo lee");
  expect(initials()).toHaveTextContent("BL");
  expect(initials()).toHaveClass("bg-lost");
});

test("the button opens the browser's own choice of file", async () => {
  const { user } = open(ann);
  let opened = 0;
  input().addEventListener("click", () => opened++);
  await user.click(screen.getByRole("button", { name: "Add picture" }));
  expect(opened).toBe(1);
});

test.each([
  ["image/png", PNG],
  ["image/jpeg", "\xff\xd8\xff the rest"],
  ["image/webp", "RIFF\x10\0\0\0WEBP the rest"],
])("a chosen %s shows at once, whatever its name, and is sent when saved", async (type, content) => {
  const { sent, user } = open(ann);
  await user.upload(input(), file(content, "photo", ""));
  await waitFor(() => expect(picture()).toHaveAttribute("src", `data:${type};base64,${btoa(content)}`));
  expect(buttons()).toEqual(["Change picture", "Remove picture"]);
  expect(sent).toEqual([]);
  await user.click(save());
  await waitFor(() =>
    expect(sent).toEqual([{ method: "PATCH", path: "/contacts/6", body: { avatar: btoa(content) } }]),
  );
});

test("removing the picture sends null, and the focus moves to the button that is left", async () => {
  const { sent, user } = open(withPicture);
  await waitFor(() => expect(picture()).toHaveAttribute("src", addressOf("the saved picture")));
  await user.click(screen.getByRole("button", { name: "Remove picture" }));
  expect(screen.getByRole("button", { name: "Add picture" })).toHaveFocus();
  expect(picture()).toBeNull();
  expect(initials()).toHaveTextContent("AL");
  await user.click(save());
  await waitFor(() => expect(sent).toEqual([{ method: "PATCH", path: "/contacts/6", body: { avatar: null } }]));
});

test("a picture that is chosen and removed again isn't sent", async () => {
  const { sent, user } = open();
  await user.type(screen.getByLabelText(/Name/), "Bo");
  await user.upload(input(), file(PNG));
  await user.click(await screen.findByRole("button", { name: "Remove picture" }));
  await user.click(save());
  await waitFor(() => expect(sent).toEqual([{ method: "POST", path: "/contacts", body: { name: "Bo" } }]));
});

test.each([
  ["a file of another type", file("GIF89a the rest"), /can't be read as a picture.*JPEG, PNG or WebP/],
  ["an empty file", file(""), /can't be read as a picture/],
  ["a file over 2 MB", file(PNG.padEnd(2 * 1024 * 1024 + 1)), /over 2 MB.*JPEG, PNG or WebP/],
])("%s is refused at once, and the picture stays", async (_, chosen, message) => {
  const { sent, user } = open(withPicture);
  await waitFor(() => expect(picture()).not.toBeNull());
  await user.upload(input(), chosen);
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Change picture" })).toHaveAccessibleDescription(message),
  );
  expect(picture()).toHaveAttribute("src", addressOf("the saved picture"));
  await user.upload(input(), file(PNG)); // a good one takes the message away
  await waitFor(() => expect(field().queryByText(message)).not.toBeInTheDocument());
  expect(sent).toEqual([]);
});

test("a picture changed in another window while the form is open shows as it is now", async () => {
  fakeBackend({
    "GET /organizations": [],
    "GET /contacts/6/avatar": () => ({ body: screen.queryByText("Changed") ? "the new picture" : "the saved picture" }),
  });
  function Page() {
    const [version, setVersion] = useState("v1");
    return (
      <>
        <ContactForm contact={{ ...ann, avatar_version: version }} onClose={() => {}} />
        <button onClick={() => setVersion("v2")}>{version === "v1" ? "Change it" : "Changed"}</button>
      </>
    );
  }
  show(<Page />);
  await waitFor(() => expect(picture()).toHaveAttribute("src", addressOf("the saved picture")));
  fireEvent.click(screen.getByText("Change it"));
  await waitFor(() => expect(picture()).toHaveAttribute("src", addressOf("the new picture")));
});

test("the buttons follow a picture removed or added in another window while the form is open", async () => {
  const sent = fakeBackend({
    "GET /organizations": [],
    "GET /contacts/6/avatar": "the saved picture",
    "PATCH /contacts/6": ann,
  });
  function Page() {
    const [version, setVersion] = useState<string | null>("v1");
    return (
      <>
        <ContactForm contact={{ ...ann, avatar_version: version }} onClose={() => {}} />
        <button onClick={() => setVersion(version ? null : "v2")}>Other window</button>
      </>
    );
  }
  show(<Page />);
  expect(buttons()).toEqual(["Change picture", "Remove picture"]);
  fireEvent.click(screen.getByText("Other window"));
  expect(buttons()).toEqual(["Add picture"]);
  fireEvent.click(screen.getByText("Other window"));
  expect(buttons()).toEqual(["Change picture", "Remove picture"]);
  fireEvent.click(screen.getByRole("button", { name: "Remove picture" }));
  expect(buttons()).toEqual(["Add picture"]);
  fireEvent.click(save());
  await waitFor(() => expect(sent).toEqual([{ method: "PATCH", path: "/contacts/6", body: { avatar: null } }]));
});

test("a file of exactly 2 MB is accepted", async () => {
  const { user } = open(ann);
  await user.upload(input(), file(PNG.padEnd(2 * 1024 * 1024)));
  expect(await screen.findByRole("button", { name: "Remove picture" })).toBeInTheDocument();
});

test("a refusal from the backend shows beside the field, and what was typed can still be saved", async () => {
  const message = "This picture is too small";
  let tries = 0;
  const { sent, user } = open(withPicture, () =>
    ++tries === 1 ? { status: 422, body: { message: "Look again", fields: { avatar: message } } } : { body: ann },
  );
  await user.clear(screen.getByLabelText("Phone"));
  await user.type(screen.getByLabelText("Phone"), "555");
  await user.upload(input(), file(PNG));
  await waitFor(() => expect(picture()).toHaveAttribute("src", `data:image/png;base64,${btoa(PNG)}`));
  await user.click(save());
  const button = screen.getByRole("button", { name: "Change picture" });
  await waitFor(() => expect(button).toHaveAccessibleDescription(message));
  expect(button).toHaveFocus();
  await waitFor(() => expect(picture()).toHaveAttribute("src", addressOf("the saved picture")));
  expect(screen.getByLabelText("Phone")).toHaveValue("555");
  await user.click(save());
  await waitFor(() => expect(sent.at(-1)!.body).toEqual({ phone: "555" }));
});
