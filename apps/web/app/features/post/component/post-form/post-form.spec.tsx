import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { PostFormFields } from "./post-form";

describe("PostFormFields", () => {
  it("タイトルと本文の入力欄が表示される", () => {
    render(<PostFormFields onSubmit={() => {}} />);

    expect(screen.getByLabelText("タイトル")).toBeTruthy();
    expect(screen.getByLabelText("本文")).toBeTruthy();
  });

  it("タイトルが空のまま送信するとエラーが出て送信されない", async () => {
    const onSubmit = vi.fn();
    render(<PostFormFields onSubmit={onSubmit} />);

    fireEvent.click(screen.getByRole("button", { name: "作成する" }));

    expect(await screen.findByText("タイトルを入力してください")).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("入力して送信するとonSubmitが入力値で呼ばれる", async () => {
    const onSubmit = vi.fn();
    render(<PostFormFields onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText("タイトル"), { target: { value: "タイトル" } });
    fireEvent.change(screen.getByLabelText("本文"), { target: { value: "本文" } });
    fireEvent.click(screen.getByRole("button", { name: "作成する" }));

    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });
    expect(onSubmit.mock.calls[0]?.[0]).toEqual({ title: "タイトル", content: "本文" });
  });

  it("送信中は入力とボタンが無効になる", () => {
    render(<PostFormFields onSubmit={() => {}} isPending />);

    // Spinner が `aria-label="Loading"` を持つため、送信中のアクセシブル名は「Loading 作成する」になる
    expect((screen.getByLabelText("タイトル") as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: /作成する/ }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });
});
