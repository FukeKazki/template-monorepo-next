"use client";

import { valibotResolver } from "@hookform/resolvers/valibot";
import { Controller, useForm } from "react-hook-form";

import { Button } from "@/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/ui/field";
import { Input } from "@/ui/input";
import { Spinner } from "@/ui/spinner";
import { Textarea } from "@/ui/textarea";

import { type CreatePostInput, CreatePostInputSchema } from "../../action/create-post-schema";

export type PostFormFieldsProps = {
  onSubmit: (values: CreatePostInput) => Promise<void> | void;
  isPending?: boolean;
};

/**
 * 記事作成フォームの表示部。
 *
 * Server Actionを知らないので、Story/テストからはダミーの `onSubmit` を渡すだけで動く。
 */
export function PostFormFields({ onSubmit, isPending = false }: PostFormFieldsProps) {
  const form = useForm<CreatePostInput>({
    resolver: valibotResolver(CreatePostInputSchema),
    defaultValues: { title: "", content: "" },
  });

  return (
    <form onSubmit={form.handleSubmit(onSubmit)}>
      <FieldGroup>
        <Controller
          name="title"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="title">タイトル</FieldLabel>
              <Input {...field} id="title" disabled={isPending} aria-invalid={fieldState.invalid} />
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />

        <Controller
          name="content"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="content">本文</FieldLabel>
              <Textarea
                {...field}
                id="content"
                rows={8}
                disabled={isPending}
                aria-invalid={fieldState.invalid}
              />
              <FieldDescription>任意です。空のまま作成できます。</FieldDescription>
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />

        <Field orientation="horizontal">
          <Button type="submit" disabled={isPending}>
            {isPending && <Spinner />}
            作成する
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
}
