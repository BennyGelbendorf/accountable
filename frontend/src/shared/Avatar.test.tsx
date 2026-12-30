import { useQueryClient } from "@tanstack/react-query";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { expect, test } from "vitest";
import { useSave } from "../api/queries";
import { addressOf, fakeBackend, show } from "../test-tools";
import { scrollIntoView, view } from "../test-view";
import { Avatar, ContactLink, FILLS, initialsOf } from "./Avatar";

const circle = () => document.querySelector<HTMLElement>("[aria-hidden]")!;
const picture = () => document.querySelector("img");

/** Answers each path given, and lists what was asked for. */
function pictures(...paths: string[]) {
  const asked: string[] = [];
  fakeBackend(
    Object.fromEntries(
      paths.map((path) => [
        `GET ${path}`,
        () => {
          asked.push(path);
          return { body: path };
        },
      ]),
    ),
  );
  return asked;
}

test.each([
  ["Ann", "A"],
  ["Ann Lee", "AL"],
  ["Ann van der Berg", "AB"],
  ["ann lee", "AL"],
  ["élan ørsted", "ÉØ"],
  ["e\u0301lan", "É"], // the same letter, written as two characters
  ["  Ann   Lee  ", "AL"],
  ["Ann Lee (Acme)", "AA"],
  ["王 小明", "王小"],
  ["", ""],
  ["?", ""],
])("the initials of %j are %j", (name, initials) => expect(initialsOf(name)).toBe(initials));

test("a contact keeps its color when its name changes", () => {
  const colorOf = (id: number | undefined, name: string) => {
    const { unmount } = show(<Avatar id={id} name={name} version={null} size="list" />);
    const found = [...circle().classList].find((name) => name.startsWith("bg-"));
    unmount();
    return found;
  };
  expect(colorOf(6, "Ann")).toBe(colorOf(6, "Zoe Bennett"));
  expect(new Set([1, 2, 3, 4].map((id) => colorOf(id, "Ann"))).size).toBe(FILLS.length);
  expect(colorOf(undefined, "Ann")).toBe("bg-lost");
});

test("shows the initials until the picture has loaded", async () => {
  let finish: (answer: { body: unknown }) => void = () => {};
  fakeBackend({ "GET /contacts/6/avatar": () => new Promise((resolve) => (finish = resolve)) });
  show(<Avatar id={6} name="Ann Lee" version="v1" size="page" />);
  expect(circle()).toHaveTextContent("AL");
  expect(picture()).toBeNull();
  await waitFor(() => {
    finish({ body: "a picture" });
    expect(picture()).toHaveAttribute("src", addressOf("a picture"));
  });
});

test("shows the initials when the picture can't be loaded, or can't be shown", async () => {
  fakeBackend({
    "GET /contacts/6/thumbnail": () => ({ status: 404, body: { message: "Gone" } }),
    "GET /contacts/7/thumbnail": "not a picture",
  });
  const first = show(<Avatar id={6} name="Ann Lee" version="v1" size="list" />);
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
  expect(circle()).toHaveTextContent("AL");
  expect(picture()).toBeNull();
  first.unmount();
  show(<Avatar id={7} name="Bo" version="v1" size="list" />);
  await waitFor(() => expect(picture()).not.toBeNull());
  fireEvent.error(picture()!);
  expect(picture()).toBeNull();
  expect(circle()).toHaveTextContent("B");
});

test("asks for nothing without a picture, or before it comes into view", async () => {
  view.isInView = false;
  const asked = pictures("/contacts/6/thumbnail");
  show(
    <>
      <Avatar id={5} name="Bo" version={null} size="list" />
      <Avatar id={6} name="Ann" version="v1" size="list" />
    </>,
  );
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
  expect(asked).toEqual([]);
  act(scrollIntoView);
  await waitFor(() => expect(picture()).not.toBeNull());
  expect(asked).toEqual(["/contacts/6/thumbnail"]);
});

test.each([
  ["page", "avatar"],
  ["form", "avatar"],
  ["list", "thumbnail"],
  ["small", "thumbnail"],
] as const)("the size called %s uses the %s", async (size, image) => {
  const asked = pictures(`/contacts/6/${image}`);
  show(<Avatar id={6} name="Ann" version="v1" size={size} />);
  await waitFor(() => expect(asked).toEqual([`/contacts/6/${image}`]));
});

test("a picture is asked for again only when its version changes, and takes the place of the old one", async () => {
  let asked = 0;
  fakeBackend({ "GET /contacts/6/thumbnail": () => ({ body: ++asked }), "PATCH /deals/1": {} });
  function Page() {
    const [version, setVersion] = useState("v1");
    const { mutate, isSuccess } = useSave();
    const client = useQueryClient();
    const kept = client.getQueriesData({ queryKey: ["picture"] }).map(([, picture]) => picture);
    return (
      <>
        <Avatar id={6} name="Ann" version={version} size="list" />
        <button onClick={() => mutate({ method: "PATCH", path: "/deals/1", body: {} })}>Save a deal</button>
        <button onClick={() => setVersion("v2")}>Change the picture</button>
        <button onClick={() => setVersion("v1")}>Open an older list</button>
        <output>{isSuccess && `Saved. Kept: ${kept.join()}`}</output>
      </>
    );
  }
  show(<Page />);
  await waitFor(() => expect(picture()).toHaveAttribute("src", addressOf(1)));
  fireEvent.click(screen.getByText("Save a deal"));
  expect(await screen.findByText(`Saved. Kept: ${addressOf(1)}`)).toBeInTheDocument();
  await act(async () => void window.dispatchEvent(new Event("focus")));
  expect(asked).toBe(1);

  fireEvent.click(screen.getByText("Change the picture"));
  await waitFor(() => expect(picture()).toHaveAttribute("src", addressOf(2)));
  fireEvent.click(screen.getByText("Save a deal"));
  expect(await screen.findByText(`Saved. Kept: ${addressOf(2)},${addressOf(2)}`)).toBeInTheDocument();
  for (const button of ["Open an older list", "Change the picture"]) {
    fireEvent.click(screen.getByText(button));
    expect(picture()).toHaveAttribute("src", addressOf(2)); // at once, without the initials in between
  }
  expect(asked).toBe(2);
});

test("an old picture that arrives late doesn't take the place of the new one", async () => {
  const answers: ((answer: { body: unknown }) => void)[] = [];
  fakeBackend({ "GET /contacts/6/thumbnail": () => new Promise((resolve) => answers.push(resolve)) });
  const both = (
    <>
      <Avatar id={6} name="Ann" version="v1" size="list" />
      <Avatar id={6} name="Ann" version="v2" size="list" />
    </>
  );
  show(both);
  await waitFor(() => expect(answers).toHaveLength(2));
  await act(async () => answers[1]!({ body: "new" }));
  await waitFor(() => expect(picture()).toHaveAttribute("src", addressOf("new")));
  await act(async () => answers[0]!({ body: "old" }));
  await waitFor(() => expect(document.querySelectorAll("img")).toHaveLength(2));
  expect(document.querySelectorAll("img")[1]).toHaveAttribute("src", addressOf("new"));
});

test("a screen reader finds the name and skips the picture", () => {
  show(<ContactLink id={6} name="Ann Lee" version={null} />);
  expect(screen.getByRole("link", { name: "Ann Lee" })).toHaveAttribute("href", "/contacts/6");
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
  expect(circle()).toHaveTextContent("AL");
});

test("no contact is a dash", () => {
  show(<ContactLink id={null} name={null} version={null} />);
  expect(screen.getByText("Empty")).toBeInTheDocument();
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});
