import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { PostFormFields } from "./post-form";

const meta = {
  title: "features/post/PostForm",
  component: PostFormFields,
  args: {
    onSubmit: () => {},
  },
} satisfies Meta<typeof PostFormFields>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Pending: Story = {
  args: { isPending: true },
};
